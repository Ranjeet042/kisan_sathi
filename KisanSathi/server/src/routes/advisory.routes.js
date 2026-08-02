// Advisory endpoint: combines live weather, AI reasoning, and a follow-up
// question. Public so the marketing site can show it.

import { Router } from 'express';
import { z } from 'zod';
import { authOptional } from '../middleware/auth.middleware.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { getWeather } from '../services/weather.service.js';
import { chatAnswer, weatherAdvisory } from '../services/ai.service.js';
import { isSupportedLang } from '../utils/languages.js';

const r = Router();

const schema = z.object({
  lat: z.coerce.number(),
  lon: z.coerce.number(),
  cropSlug: z.string().optional(),
  language: z.string().refine(isSupportedLang).optional().default('en'),
  question: z.string().optional(),
});

r.get('/', authOptional, asyncHandler(async (req, res) => {
  const input = schema.parse(req.query);
  const wx = await getWeather(input.lat, input.lon);
  const wxSummary = {
    current: wx.current,
    next24h: wx.forecast.slice(0, 8),
    next7d: wx.forecast,
  };
  // The AI parts are best-effort: weather alone is still useful. Report which
  // ones degraded instead of returning bare nulls the client can't explain.
  const degraded = [];
  let ai;
  try {
    ai = await weatherAdvisory({ weather: wxSummary, cropSlug: input.cropSlug, language: input.language });
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('[advisory] weatherAdvisory failed:', err?.message || err);
    ai = null;
    degraded.push('ai');
  }
  let answer = null;
  if (input.question) {
    try {
      answer = await chatAnswer({
        question: input.question,
        language: input.language,
        context: { weather: wxSummary, cropSlug: input.cropSlug },
      });
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error('[advisory] chatAnswer failed:', err?.message || err);
      answer = null;
      degraded.push('answer');
    }
  }
  res.json({ weather: wxSummary, ai, answer, degraded });
}));

export default r;