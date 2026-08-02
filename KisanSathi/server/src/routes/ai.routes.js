// AI utility routes: language detection, translation.

import { Router } from 'express';
import { z } from 'zod';
import { authOptional } from '../middleware/auth.middleware.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { detectLanguage, translate } from '../services/ai.service.js';
import { isSupportedLang, SUPPORTED_LANGUAGES } from '../utils/languages.js';

const r = Router();

r.get('/languages', (req, res) => res.json({ languages: SUPPORTED_LANGUAGES }));

r.post('/detect', authOptional, asyncHandler(async (req, res) => {
  const { text } = z.object({ text: z.string().min(1).max(2000) }).parse(req.body);
  let code = await detectLanguage(text);
  if (!isSupportedLang(code)) code = 'en';
  res.json({ code, supported: isSupportedLang(code) });
}));

r.post('/translate', authOptional, asyncHandler(async (req, res) => {
  const { text, target } = z.object({
    text: z.string().min(1).max(2000),
    target: z.string().refine(isSupportedLang),
  }).parse(req.body);
  const out = await translate({ text, target });
  res.json({ translation: out });
}));

export default r;
