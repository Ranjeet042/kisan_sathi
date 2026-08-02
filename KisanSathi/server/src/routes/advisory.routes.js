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
  let ai;
  try {
    ai = await weatherAdvisory({ weather: wxSummary, cropSlug: input.cropSlug, language: input.language });
  } catch { ai = null; }
  let answer = null;
  if (input.question) {
    try {
      answer = await chatAnswer({
        question: input.question,
        language: input.language,
        context: { weather: wxSummary, cropSlug: input.cropSlug },
      });
    } catch { answer = null; }
  }
  res.json({ weather: wxSummary, ai, answer });
}));

export default r;