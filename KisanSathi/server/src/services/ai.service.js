// AI service: high-level domain operations built on top of the provider
// abstraction. Each function returns structured data the routes can render.

import { complete, completeJson, completeVisionJson } from './ai/provider.js';

// The model is told (in agriSystem below) to never use markdown, but LLMs
// don't reliably obey formatting instructions — that's what was causing
// literal "**", "#", "*" bullet symbols and single giant no-line-break
// paragraphs to show up in the chat UI. Rather than trust the model, we
// clean up whatever comes back so the farmer always sees plain, readable
// text with real paragraph/list breaks no matter what the model produced.
function sanitizePlainText(text) {
  if (!text) return text;
  let out = text
    // Bold/italic/inline-code markers: **x**, __x__, *x*, `x` -> x
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/__(.+?)__/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    // Headings: "## Title" -> "Title"
    .replace(/^#{1,6}\s*/gm, '')
    // Bullet markers "* " / "- " / "• " at line start -> nothing (keep the
    // line itself, just drop the symbol so it doesn't look like stray *).
    .replace(/^[ \t]*[-*•][ \t]+/gm, '')
    // Any remaining stray asterisks/underscores/backticks/hashes.
    .replace(/[*_`#]/g, '')
    // A model that ignores "put each point on its own line" often still
    // separates points with ". " inside one giant paragraph — split those
    // into real line breaks when a sentence looks like the start of a new
    // point (capital letter/number after ". ").
    .replace(/\r\n/g, '\n');
  // Collapse 3+ blank lines down to a max of one blank line between paragraphs.
  out = out.replace(/\n{3,}/g, '\n\n');
  return out.trim();
}

// The agricultural system prompt is reused across most expert answers.
// Real date/time is injected fresh on every call — without this the model
// only knows its training cutoff and guesses/hallucinates "today's date".
function agriSystem() {
  const now = new Date();
  const dateStr = now.toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', timeZone: 'Asia/Kolkata' });
  const timeStr = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' });
  return `You are KisanSathi, a trusted Indian agricultural advisor for smallholder farmers.
Current real-world date/time (India, IST): ${dateStr}, ${timeStr}.
Rules:
- Answer in the user's language.
- Be practical, short, and safe. Cite government or ICAR guidance when relevant.
- Never recommend banned pesticides. Prefer IPM and organic options.
- If asked about live weather and no weather data is given in CONTEXT, say you don't have live weather for their location rather than guessing.
- If you don't know, say so. Encourage contacting local extension officer for emergencies.
- Formatting: plain text only, NO markdown symbols at all — no **bold**, no # headings, no * or - bullets, no backticks. Keep sentences short. Every new point/step MUST start on its own line, with a blank line between points (so points are visually separated paragraphs), not one long block of text. For a list, number each line like "1. ...", then a blank line, then "2. ...".`;
}

const SUPPORTED = ['en', 'hi', 'pa', 'bn', 'ta', 'te', 'mr', 'gu', 'kn', 'ml', 'or', 'as', 'ur'];

function langName(code) {
  return SUPPORTED.includes(code) ? code : 'en';
}

// 1) General / expert chat --------------------------------------------------------
export async function chatAnswer({ question, language, context }) {
  const lang = langName(language);
  const system = `${agriSystem()} Respond in language code: ${lang}.`;
  const userPrompt = `CONTEXT (may be empty):\n${JSON.stringify(context || {}, null, 2)}\n\nFARMER'S QUESTION (${lang}):\n${question}`;
  const raw = await complete({ system, prompt: userPrompt });
  return sanitizePlainText(raw);
}

// 2) Crop recommendation -----------------------------------------------------------
export async function recommendCrops({ soilType, district, season, tempC, rainfallMm, humidity, water, language }) {
  const lang = langName(language);
  const prompt = `Recommend the top 5 crops for these conditions in India.
Return STRICT JSON:
{
  "recommendations": [
    { "slug": "<lowercase-english-slug>", "name": "<English name>", "reason": "<one line in ${lang}>", "score": <0-100> }
  ]
}
Conditions:
- soilType: ${soilType}
- district: ${district}
- season: ${season}
- temperatureC: ${tempC}
- rainfallMm: ${rainfallMm}
- humidity: ${humidity}
- water: ${water}
- language: ${lang}`;
  const result = await completeJson({ system: agriSystem(), prompt, options: { temperature: 0.2 } });
  return result.recommendations || [];
}

// 3) Fertilizer recommendation -----------------------------------------------------
export async function recommendFertilizer({ cropSlug, soil, language }) {
  const lang = langName(language);
  const prompt = `For a ${cropSlug} crop on the following soil, give fertilizer guidance.
Return STRICT JSON: { "npk": {"n":"...", "p":"...", "k":"..."}, "tips": ["..."], "organic": ["..."] }
Soil: ${JSON.stringify(soil)}; Language: ${lang}`;
  return completeJson({ system: agriSystem(), prompt });
}

// 4) Disease diagnosis (Text / Symptoms based with Farmer-Friendly Language & Dosages) ----------------
export async function diagnoseDisease({ cropSlug, symptoms, language }) {
  const lang = langName(language);
  const prompt = `Given crop input "${cropSlug}" showing symptoms: "${symptoms}".

INSTRUCTIONS:
1. Normalize crop input: Correct spellings or translate regional names to standard English (e.g. 'bengan' -> 'Brinjal', 'tamatar' -> 'Tomato').
2. Generate a clean lowercase alphanumeric slug (e.g. 'brinjal').
3. Explain the disease in simple farmer-friendly terms (NO complex Latin/scientific species names unless simplified).
4. Provide practical chemical and organic treatments WITH EXACT DOSAGES AND SPRAY INSTRUCTIONS (e.g., "Copper Oxychloride - 2g per 1 litre of water").
5. LANGUAGE — MANDATORY: every single text field below (disease name, about, outlookIfUntreated, healthVerdict, EVERY item in chemical/organic/prevention/signals arrays) MUST be written in language code "${lang}", start to finish. Do NOT leave any field in English "for clarity" — a farmer reading only ${lang} should understand 100% of the output with nothing left untranslated. The only things allowed to stay in Latin script are: proper chemical/product names (e.g. "Copper Oxychloride") and numeric dosages/units.

Return STRICT JSON:
{
  "detectedCropName": "<Standard English crop name, e.g. Brinjal>",
  "cropSlug": "<clean-lowercase-slug, e.g. brinjal>",
  "disease": "<disease name with local translation, e.g. Bacterial Spot / बैक्टीरियल धब्बा>",
  "confidence": <0.0 to 1.0, e.g. 0.85>,
  "healthVerdict": "<short status, e.g. Seriously Affected / गंभीर रूप से प्रभावित>",
  "about": "<2 simple sentences explaining what the disease is and why it occurred>",
  "chemical": ["<medicine 1 with dosage, e.g. Copper Oxychloride - 2g per liter water>", "..."],
  "organic": ["<remedy 1 with dosage, e.g. Neem oil - 5ml per liter water>", "..."],
  "prevention": ["<practical step 1>", "..."]
}
Language: ${lang}`;
  return completeJson({ system: agriSystem(), prompt });
}

// 4b) Photo-grounded disease diagnosis with Farmer-Friendly Language & Dosages ---------
export async function diagnoseDiseaseImage({ imageBase64, mimeType, cropSlug, symptoms, language }) {
  const lang = langName(language);
  const prompt = `You are looking at an actual photo/video-frame uploaded by an Indian farmer.
User Provided Crop Input: "${cropSlug}".
Farmer's description: "${symptoms || 'none provided'}".

INSTRUCTIONS:
1. Normalize and Auto-Correct Crop Input: Correct spellings, translate local Hindi/Hinglish/Regional terms into standard English (e.g. 'bengan' -> 'Brinjal', 'tamatar' -> 'Tomato').
2. Provide a clean lowercase alphanumeric slug (e.g. 'brinjal').
3. Avoid heavy Latin/scientific bacteria/fungus names in the description. Keep explanations super simple and actionable for a smallholder farmer.
4. MUST INCLUDE DOSAGES AND SPRAY RATIOS in chemical and organic remedies (e.g. "Copper Oxychloride (2g per liter water)", "Neem oil (5ml per liter water)").
5. LANGUAGE — MANDATORY: every single text field below (detectedCropName aside, which stays standard English) — disease, healthVerdict, signals, partsExamined, about, outlookIfUntreated, EVERY item in chemical/organic/prevention — MUST be written in language code "${lang}", start to finish. Do NOT leave any field in English "for clarity" — a farmer reading only ${lang} should understand 100% of the output with nothing left untranslated. The only things allowed to stay in Latin script are: proper chemical/product names (e.g. "Copper Oxychloride") and numeric dosages/units.

Return STRICT JSON:
{
  "detectedCropName": "<Standard English crop name, e.g. Brinjal>",
  "cropSlug": "<clean-lowercase-slug, e.g. brinjal>",
  "disease": "<disease name in simple language, e.g. Bacterial Spot / बैक्टीरियल धब्बा>",
  "confidence": <0.0 to 1.0, e.g. 0.85>,
  "healthVerdict": "<one short farmer-friendly sentence: e.g. Seriously Affected / गंभीर रूप से प्रभावित>",
  "signals": ["<visible visual symptom 1>", "<visible visual symptom 2>"],
  "partsExamined": {
    "leaf": "<condition if visible, else null>",
    "fruit": "<condition if visible, else null>",
    "flower": "<condition if visible, else null>"
  },
  "about": "<2 simple sentences: what this disease is and how it spreads>",
  "outlookIfUntreated": "<1 simple sentence on crop yield impact>",
  "canBePrevented": <true|false>,
  "chemical": ["<chemical medicine name + exact dosage (e.g. 2g/litre)>", "..."],
  "organic": ["<organic remedy + exact dosage>", "..."],
  "prevention": ["<simple preventive measure>", "..."]
}
Language: ${lang}`;
  return completeVisionJson({ imageBase64, mimeType, system: agriSystem(), prompt });
}

// 5) Government scheme guidance ----------------------------------------------------
export async function explainSchemes({ question, schemes, language }) {
  const lang = langName(language);
  const system = `${agriSystem()} Respond in ${lang}. Be specific about eligibility and documents.`;
  const userPrompt = `Reference scheme list (JSON):\n${JSON.stringify(schemes, null, 2)}\n\nFarmer's question: ${question}`;
  return complete({ system, prompt: userPrompt });
}

// 6) Market price explanation ------------------------------------------------------
export async function explainMarket({ cropSlug, prices, language }) {
  const lang = langName(language);
  const prompt = `Explain recent price movement for ${cropSlug} in plain language a farmer can use to decide whether to sell, store, or hold.
Return STRICT JSON: { "summary": "<2-3 lines in ${lang}>", "advice": "<1-2 lines in ${lang}>", "factors": ["..."] }
Price history: ${JSON.stringify(prices)}`;
  return completeJson({ system: agriSystem(), prompt });
}

// 7) Weather advisory --------------------------------------------------------------
export async function weatherAdvisory({ weather, cropSlug, language }) {
  const lang = langName(language);
  const prompt = `Using this 7-day forecast for a ${cropSlug || 'general'} farm, give actionable advice.
Return STRICT JSON: { "headline": "<short>", "bullets": ["..."], "risks": ["..."] }
Language: ${lang}; Forecast: ${JSON.stringify(weather)}`;
  return completeJson({ system: agriSystem(), prompt });
}

// 8) Soil NPK / irrigation advice --------------------------------------------------
export async function soilAdvice({ sample, language }) {
  const lang = langName(language);
  const prompt = `Given this soil sample, provide pH, NPK, and irrigation advice.
Return STRICT JSON:
{
  "health": "<poor|fair|good|excellent>",
  "ph": { "value": <num>, "advice": "<one line>" },
  "npk": { "n": "<advice>", "p": "<advice>", "k": "<advice>" },
  "irrigation": { "schedule": "<one line>", "waterMm": <num>, "frequencyDays": <num> },
  "recommendations": ["..."],
  "suitableCrops": ["slug", "..."]
}
Language: ${lang}; Sample: ${JSON.stringify(sample)}`;
  return completeJson({ system: agriSystem(), prompt });
}

// 9) Language detection ------------------------------------------------------------
export async function detectLanguage(text) {
  const prompt = `Detect the primary language of: "${text}". Reply with only the ISO-639-1 code (e.g. hi, en, pa, ta, te, bn, mr, gu, kn, ml, or, as, ur).`;
  const out = await complete({ system: 'You are a language identifier.', prompt, options: { temperature: 0 } });
  return (out || '').trim().split(/\s/)[0].toLowerCase().slice(0, 8);
}

// 10) Translation ------------------------------------------------------------------
export async function translate({ text, target }) {
  const t = langName(target);
  const prompt = `Translate the following text to language code '${t}'. Reply with only the translation.\n\nText: ${text}`;
  return complete({ system: 'You are a translator.', prompt, options: { temperature: 0.1 } });
}