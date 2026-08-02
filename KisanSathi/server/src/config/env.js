// Centralized, validated env access. Throws early if a required var is missing.

import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().default(5000),
  CLIENT_ORIGIN: z.string().url().default('http://localhost:5173'),
  MONGODB_URI: z.string().min(1),
  JWT_SECRET: z.string().min(16, 'JWT_SECRET must be at least 16 chars'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  BCRYPT_ROUNDS: z.coerce.number().default(12),
  ML_SERVICE_URL: z.string().url().default('http://localhost:8000'),
  OPENWEATHER_API_KEY: z.string().optional().default(''),
  OPENWEATHER_BASE_URL: z.string().url().default('https://api.openweathermap.org/data/2.5'),
  GOOGLE_GEMINI_API_KEY: z.string().optional().default(''),
  // "-latest" aliases auto-track Google's newest stable model under that
  // name, so this doesn't need updating every time Google retires a
  // dated model string (which is what broke gemini-2.5-flash here — it
  // 404'd on every key because that exact model name is no longer valid
  // for this API version/project, not because of a key/quota problem).
  GEMINI_MODEL: z.string().default('gemini-flash-latest'),
  // Multi-key Gemini rotation: if a call to key 1 hits a rate limit (429) or
  // is otherwise unavailable, the next configured key is tried immediately,
  // before falling back to a different provider entirely. All three are
  // optional — GEMINI_API_KEY_1 falls back to GOOGLE_GEMINI_API_KEY so
  // existing single-key setups keep working unchanged.
  GEMINI_API_KEY_1: z.string().optional().default(''),
  GEMINI_API_KEY_2: z.string().optional().default(''),
  GEMINI_API_KEY_3: z.string().optional().default(''),
  // Fallback providers, used only once every configured Gemini key has been
  // tried and failed. Both optional — if not set, that fallback is simply
  // skipped and the original Gemini error is what the caller sees.
  GROQ_API_KEY: z.string().optional().default(''),
  GROQ_MODEL: z.string().default('llama-3.3-70b-versatile'),
  OPENROUTER_API_KEY: z.string().optional().default(''),
  // Free OpenRouter model IDs rotate frequently (providers add/pull models
  // with little notice) — this one is confirmed free + vision-capable as of
  // July 2026. If it starts 404ing/erroring, check the current free+vision
  // list at https://openrouter.ai/models?fmt=cards and swap this default
  // (or just set OPENROUTER_VISION_MODEL in .env, no code change needed).
  OPENROUTER_VISION_MODEL: z.string().default('google/gemma-4-31b-it:free'),
  AGMARKNET_BASE_URL: z.string().url().default('https://api.data.gov.in/resource/9ef84268-d588-465a-a308-a864a43d0070'),
  // Cloudinary configuration for image storage
  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),
  CLOUDINARY_UPLOAD_PRESET: z.string().optional(),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  // eslint-disable-next-line no-console
  console.error('[env] invalid configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const config = parsed.data;
