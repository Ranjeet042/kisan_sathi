// Government schemes: search, list, eligibility check, AI explainer.

import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../utils/asyncHandler.js';
import { Scheme } from '../models/Scheme.js';
import { Notification } from '../models/Notification.js';
import { explainSchemes } from '../services/ai.service.js';
import { isSupportedLang } from '../utils/languages.js';
import { authOptional, authRequired } from '../middleware/auth.middleware.js';
import { containsRegex } from '../utils/regex.js';

const r = Router();

r.get('/', asyncHandler(async (req, res) => {
  const { q = '', level, state, category, page = 1, limit = 50 } = req.query;
  const filter = {};
  if (q) filter.$or = [{ name: containsRegex(q) }, { slug: containsRegex(q) }];
  if (level) filter.level = String(level);
  if (state) filter.state = String(state);
  if (category) filter.category = String(category);
  const skip = (Number(page) - 1) * Number(limit);
  const [items, total] = await Promise.all([
    Scheme.find(filter).sort({ name: 1 }).skip(skip).limit(Number(limit)).lean(),
    Scheme.countDocuments(filter),
  ]);
  res.json({ items, total, page: Number(page), limit: Number(limit) });
}));

r.get('/:slug', asyncHandler(async (req, res) => {
  const item = await Scheme.findOne({ slug: req.params.slug }).lean();
  if (!item) return res.status(404).json({ error: { code: 'not_found', message: 'Scheme not found' } });
  res.json({ item });
}));

const eligibilitySchema = z.object({
  age: z.coerce.number().optional(),
  farmerType: z.enum(['small', 'marginal', 'tenant', 'large', 'other']).optional(),
  state: z.string().optional(),
  district: z.string().optional(),
  landHa: z.coerce.number().optional(),
  crops: z.array(z.string()).optional().default([]),
});

r.post('/eligibility', authRequired, asyncHandler(async (req, res) => {
  const input = eligibilitySchema.parse(req.body);
  const all = await Scheme.find().lean();
  const matched = all.filter((s) => {
    const e = s.eligibility || {};
    if (e.states && e.states.length && input.state && !e.states.includes(input.state)) return false;
    if (e.crops && e.crops.length && !(input.crops || []).some((c) => e.crops.includes(c))) return false;
    if (e.maxLandHa != null && input.landHa != null && input.landHa > e.maxLandHa) return false;
    if (e.farmerTypes && e.farmerTypes.length && input.farmerType && !e.farmerTypes.includes(input.farmerType)) return false;
    if (e.minAge != null && input.age != null && input.age < e.minAge) return false;
    if (e.maxAge != null && input.age != null && input.age > e.maxAge) return false;
    return true;
  });
  
  // Create notification for eligible schemes
  if (matched.length > 0) {
    await Notification.create({
      user: req.userId,
      type: 'scheme',
      severity: 'info',
      title: `${matched.length} Government Schemes Available`,
      body: `You are eligible for ${matched.length} government schemes. Check the schemes page for details and application deadlines.`,
      data: { schemeCount: matched.length, schemeSlugs: matched.map(s => s.slug) },
    });
  }
  
  res.json({ schemes: matched, total: matched.length });
}));

const askSchema = z.object({
  question: z.string().min(2).max(1000),
  language: z.string().refine(isSupportedLang).optional().default('en'),
  slugs: z.array(z.string()).optional().default([]),
});

r.post('/ask', authOptional, asyncHandler(async (req, res) => {
  const body = askSchema.parse(req.body);
  const schemes = body.slugs.length
    ? await Scheme.find({ slug: { $in: body.slugs } }).lean()
    : await Scheme.find().limit(20).lean();
  const answer = await explainSchemes({ question: body.question, schemes, language: body.language });
  res.json({ answer, referenced: schemes.map((s) => ({ slug: s.slug, name: s.name })) });
}));

export default r;
