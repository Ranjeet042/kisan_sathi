// -----------------------------------------------------------------------------
// AI provider — multi-layered failover.
//
//   TEXT calls  (complete / completeJson):
//     Gemini key 1 -> Gemini key 2 -> Gemini key 3 -> Groq (llama-3.3-70b)
//
//   VISION calls (completeVisionJson — image/video crop diagnosis):
//     Gemini key 1 -> Gemini key 2 -> Gemini key 3 -> OpenRouter vision model
//
// Response consistency: every layer receives the EXACT same system prompt +
// user prompt that ai.service.js already builds (crop-diagnosis wording,
// language instruction, JSON schema, tone) — nothing here rewrites or
// changes that content. Only the network call that executes the prompt
// changes when a fallback kicks in, so output structure/language/tone stays
// governed by the same prompt regardless of which backend answered it.
// -----------------------------------------------------------------------------

import { config } from '../../config/env.js';
import { ApiError } from '../../utils/ApiError.js';

// --- API keys ----------------------------------------------------------------
// Where to put these: server/.env (see server/.env.example for the full
// list with comments). GEMINI_API_KEY_1 falls back to the older
// GOOGLE_GEMINI_API_KEY var so existing single-key setups don't break.
//
//   GEMINI_API_KEY_1=AQ....        <- primary Gemini key
//   GEMINI_API_KEY_2=AQ....        <- optional 2nd Gemini key (different
//                                      Google Cloud project = separate quota)
//   GEMINI_API_KEY_3=AQ....        <- optional 3rd Gemini key
//   GROQ_API_KEY=gsk_....          <- text-only fallback (https://console.groq.com/keys)
//   OPENROUTER_API_KEY=sk-or-....  <- vision fallback   (https://openrouter.ai/keys)
const GEMINI_KEYS = [
  config.GEMINI_API_KEY_1 || config.GOOGLE_GEMINI_API_KEY,
  config.GEMINI_API_KEY_2,
  config.GEMINI_API_KEY_3,
].filter(Boolean);

const GEMINI_MODEL = config.GEMINI_MODEL; // was hardcoded to 'gemini-2.5-flash', which 404'd on every key — see env.js comment
const GEMINI_MAX_OUTPUT_TOKENS = 2000;    // increased to accommodate comprehensive diagnosis responses

export function getProvider() {
  return 'gemini'; // primary provider label; see logs for which layer actually answered a given request
}

// --- Request spacing (production-safe rate-limit avoidance) ------------------
// Retrying/rotating keys AFTER a 429 only helps so much — spacing calls out
// so we don't burst past the per-minute cap in the first place cuts down
// how often we need to fail over at all. One shared queue across all
// configured Gemini keys (rotating keys doesn't help if we're just hitting
// the same account's aggregate project quota).
const GEMINI_MIN_INTERVAL_MS = Number(process.env.GEMINI_MIN_INTERVAL_MS || 2000); // Increased to 2s
let geminiQueueTail = Promise.resolve();
function scheduleGeminiCall(fn) {
  const run = geminiQueueTail.then(async () => {
    const result = await fn();
    await new Promise((r) => setTimeout(r, GEMINI_MIN_INTERVAL_MS));
    return result;
  });
  geminiQueueTail = run.catch(() => {}); // one failure shouldn't wedge the queue
  return run;
}

// --- Circuit breaker for failing endpoints ------------------------------------
// Prevents hammering endpoints that are consistently failing
const circuitBreakerState = {
  failures: {},
  lastFailureTime: {},
  cooldownPeriod: 60000, // 1 minute cooldown
  maxFailures: 3 // Max failures before triggering cooldown
};

function shouldUseEndpoint(endpointType, keyIndex) {
  const key = `${endpointType}_${keyIndex}`;
  const failures = circuitBreakerState.failures[key] || 0;
  const lastFailure = circuitBreakerState.lastFailureTime[key] || 0;
  const now = Date.now();
  
  // Reset if cooldown period has passed
  if (now - lastFailure > circuitBreakerState.cooldownPeriod) {
    circuitBreakerState.failures[key] = 0;
    return true;
  }
  
  // Block if too many failures in cooldown period
  return failures < circuitBreakerState.maxFailures;
}

function recordFailure(endpointType, keyIndex) {
  const key = `${endpointType}_${keyIndex}`;
  circuitBreakerState.failures[key] = (circuitBreakerState.failures[key] || 0) + 1;
  circuitBreakerState.lastFailureTime[key] = Date.now();
}

function recordSuccess(endpointType, keyIndex) {
  const key = `${endpointType}_${keyIndex}`;
  circuitBreakerState.failures[key] = 0;
}

// --- Layer 1: Gemini, rotating across up to 3 keys ---------------------------
// Tries each configured key in order. A 429/503 on one key moves to the
// next key immediately (no delay — a different key has an independent
// quota, so there's nothing to wait out). Any other error (bad request,
// network failure) also moves to the next key, since a working key might
// still succeed, but the LAST error is what gets thrown if every key fails.
async function callGeminiRotating(buildUrl, body) {
  if (GEMINI_KEYS.length === 0) {
    throw new ApiError(501, 'No Gemini API key configured (set GEMINI_API_KEY_1)', 'ai_unavailable');
  }
  const { default: axios } = await import('axios');
  let lastErr;
  let attemptedKeys = 0;
  
  for (let i = 0; i < GEMINI_KEYS.length; i++) {
    const key = GEMINI_KEYS[i];
    
    // Check circuit breaker before attempting
    if (!shouldUseEndpoint('gemini', i)) {
      // eslint-disable-next-line no-console
      console.warn(`[ai] Gemini key ${i + 1}/${GEMINI_KEYS.length} is in cooldown — skipping`);
      continue;
    }
    
    try {
      attemptedKeys++;
      // eslint-disable-next-line no-await-in-loop
      const { data } = await scheduleGeminiCall(() => axios.post(buildUrl(key), body, { timeout: 25_000 }));
      recordSuccess('gemini', i);
      // eslint-disable-next-line no-console
      console.log(`[ai] Gemini key ${i + 1}/${GEMINI_KEYS.length} succeeded`);
      return data;
    } catch (err) {
      lastErr = err;
      const status = err?.response?.status;
      recordFailure('gemini', i);
      
      // 429/503 = quota/overload (the usual case). 404 = model-not-found —
      // this can happen per-key if a key's Google Cloud project doesn't
      // have that model enabled/available in its region, so a different
      // key can genuinely succeed where this one 404s; worth rotating too.
      const retryable = status === 429 || status === 503 || status === 404;
      // eslint-disable-next-line no-console
      console.warn(`[ai] Gemini key ${i + 1}/${GEMINI_KEYS.length} failed (status ${status || 'network'})${retryable && i < GEMINI_KEYS.length - 1 ? ' — rotating to next key' : ''}`);
      
      if (!retryable) break; // non-quota error (bad request etc) — rotating keys won't fix it, fail fast
    }
  }
  
  // If we attempted all keys and all failed, throw the last error
  if (attemptedKeys === 0) {
    throw new ApiError(503, 'All Gemini keys are in cooldown period — please try again later', 'ai_rate_limited');
  }
  
  throw lastErr;
}

// --- Layer 2 (text): Groq — ultra-fast Llama 3.3 70B --------------------------
async function callGroq({ system, prompt, messages }) {
  if (!config.GROQ_API_KEY) return null; // not configured — caller surfaces the original Gemini error
  const { default: axios } = await import('axios');
  const chatMessages = [];
  if (system) chatMessages.push({ role: 'system', content: system });
  if (Array.isArray(messages)) {
    for (const m of messages) chatMessages.push({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.content });
  } else {
    chatMessages.push({ role: 'user', content: prompt });
  }
  try {
    // eslint-disable-next-line no-console
    console.warn('[ai] all Gemini keys exhausted — falling back to Groq (text)');
    const { data } = await axios.post(
      'https://api.groq.com/openai/v1/chat/completions',
      { model: config.GROQ_MODEL, messages: chatMessages, max_tokens: GEMINI_MAX_OUTPUT_TOKENS, temperature: 0.4 },
      { headers: { Authorization: `Bearer ${config.GROQ_API_KEY}` }, timeout: 20_000 },
    );
    // eslint-disable-next-line no-console
    console.log('[ai] Groq fallback succeeded');
    return data?.choices?.[0]?.message?.content ?? '';
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('[ai] Groq fallback also failed:', err?.response?.data || err.message);
    return null;
  }
}

// --- Layer 2 (vision): OpenRouter free vision models ---------------------------
// Free model availability on OpenRouter rotates (providers add/pull models
// with little notice — this exact bug happened once already with a
// deprecated model id). Instead of betting on one model string, we pass a
// short list and let OpenRouter itself fall through to the next one if the
// first is unavailable/rate-limited — see their `models` array fallback:
// https://openrouter.ai/docs/features/model-routing
const OPENROUTER_VISION_FALLBACKS = [
  config.OPENROUTER_VISION_MODEL,
  'google/gemma-4-26b-a4b-it:free',
  'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free',
].filter((m, i, arr) => m && arr.indexOf(m) === i); // de-dupe in case the env var matches a fallback

async function callOpenRouterVision({ system, prompt, imageBase64, mimeType }) {
  if (!config.OPENROUTER_API_KEY) return null;
  const { default: axios } = await import('axios');
  const content = [
    { type: 'text', text: prompt },
    { type: 'image_url', image_url: { url: `data:${mimeType};base64,${imageBase64}` } },
  ];
  const messages = [];
  if (system) messages.push({ role: 'system', content: system });
  messages.push({ role: 'user', content });
  try {
    // eslint-disable-next-line no-console
    console.warn(`[ai] all Gemini keys exhausted — falling back to OpenRouter (vision), trying: ${OPENROUTER_VISION_FALLBACKS.join(' -> ')}`);
    const { data } = await axios.post(
      'https://openrouter.ai/api/v1/chat/completions',
      { models: OPENROUTER_VISION_FALLBACKS, messages, max_tokens: GEMINI_MAX_OUTPUT_TOKENS, temperature: 0.2 },
      { headers: { Authorization: `Bearer ${config.OPENROUTER_API_KEY}` }, timeout: 30_000 },
    );
    // eslint-disable-next-line no-console
    console.log(`[ai] OpenRouter vision fallback succeeded (model used: ${data?.model || 'unknown'})`);
    return data?.choices?.[0]?.message?.content ?? '';
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('[ai] OpenRouter vision fallback also failed (all models in list):', err?.response?.data || err.message);
    return null;
  }
}

// --- Public API ----------------------------------------------------------------

export async function complete({ messages, prompt, system, signal }) {
  try {
    return await geminiComplete({ messages, prompt, system, signal });
  } catch (err) {
    if (err?.code === 'ai_rate_limited' || err?.code === 'ai_unavailable') {
      const groqText = await callGroq({ system, prompt, messages });
      if (groqText != null) return groqText;
    }
    throw err;
  }
}

export async function completeJson({ messages, prompt, system, signal }) {
  const text = await complete({ messages, prompt, system, signal });
  return safeJsonParse(text);
}

// Vision-grounded JSON completion for image/video crop diagnosis. Sends the
// actual photo bytes — base64 is computed once by the caller (disease
// routes read the uploaded file into a Buffer a single time and reuse that
// same base64 string across the Gemini attempt and, if needed, the
// OpenRouter fallback, so the image is never re-encoded per attempt).
export async function completeVisionJson({ imageBase64, mimeType, prompt, system }) {
  const url = (key) => `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${key}`;
  const body = {
    contents: [{
      role: 'user',
      parts: [
        { text: prompt },
        { inlineData: { mimeType, data: imageBase64 } },
      ],
    }],
    systemInstruction: system ? { parts: [{ text: system }] } : undefined,
    generationConfig: { temperature: 0.1, maxOutputTokens: GEMINI_MAX_OUTPUT_TOKENS, responseMimeType: 'application/json' },
  };
  try {
    const data = await callGeminiRotating(url, body);
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
    return safeJsonParse(text);
  } catch (err) {
    const args = err instanceof ApiError ? [err.status, err.message, err.code] : geminiErrorArgs(err, 'Gemini vision error');
    if (args[2] === 'ai_rate_limited' || args[2] === 'ai_unavailable') {
      const orText = await callOpenRouterVision({ system, prompt, imageBase64, mimeType });
      if (orText != null) return safeJsonParse(orText);
    }
    throw new ApiError(...args);
  }
}

function safeJsonParse(text) {
  if (!text) return {};
  try { return JSON.parse(text); } catch { /* fall through */ }
  const m = text.match(/\{[\s\S]*\}|\[[\s\S]*\]/);
  if (m) {
    try { return JSON.parse(m[0]); } catch { /* fall through */ }
  }
  return { _raw: text };
}

// --- Gemini text call (rotates keys internally via callGeminiRotating) -------
async function geminiComplete({ messages, prompt, system }) {
  const url = (key) => `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${key}`;
  const contents = [];
  if (Array.isArray(messages)) {
    for (const m of messages) {
      contents.push({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] });
    }
  } else {
    contents.push({ role: 'user', parts: [{ text: prompt }] });
  }
  const body = {
    contents,
    systemInstruction: system ? { parts: [{ text: system }] } : undefined,
    generationConfig: { maxOutputTokens: GEMINI_MAX_OUTPUT_TOKENS },
  };
  try {
    const data = await callGeminiRotating(url, body);
    return data?.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
  } catch (err) {
    if (err instanceof ApiError) throw err; // already well-formed (e.g. "no keys configured")
    throw new ApiError(...geminiErrorArgs(err, 'Gemini error'));
  }
}

function geminiErrorArgs(err, label) {
  const status = err?.response?.status;
  const errorData = err?.response?.data;
  
  if (status === 429) {
    return [503, 'AI service rate limit reached (all Gemini keys quota exceeded) — please try again in 30 seconds', 'ai_rate_limited'];
  }
  if (status === 503) {
    return [503, 'AI service temporarily overloaded — please try again shortly', 'ai_unavailable'];
  }
  if (status === 404) {
    return [502, `${label}: model ${GEMINI_MODEL} not available for this API key/region — rotating to next key or fallback provider`, 'ai_unavailable'];
  }
  if (status === 400) {
    const errorMsg = errorData?.error?.message || errorData?.message || 'bad request';
    return [400, `${label}: ${errorMsg}`, 'ai_invalid_request'];
  }
  if (status === 401) {
    return [401, `${label}: invalid API key — check your GEMINI_API_KEY configuration`, 'ai_unauthorized'];
  }
  if (status === 403) {
    return [403, `${label}: access denied — check your API key permissions`, 'ai_forbidden'];
  }
  
  // Network errors or unknown
  const networkMsg = err?.code === 'ECONNABORTED' ? 'request timeout' : (err?.message || 'unknown error');
  return [502, `${label}: ${networkMsg}`, 'ai_network_error'];
}
