// Crop catalog routes.

import { Router } from 'express';
import { Crop } from '../models/Crop.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { containsRegex } from '../utils/regex.js';

const r = Router();

// Crop docs carry a `names` map ({ hi, pa, ta, te, bn, mr, gu, kn, ml, ... })
// alongside the English `name`. The UI's language switcher only affects
// static strings via i18n — dynamic data like crop names needs this
// explicit substitution, otherwise the crop dropdown/list stays in English
// no matter what language is selected.
function localize(item, lang) {
  const localName = lang && item.names && item.names[lang];
  return localName ? { ...item, name: localName } : item;
}

r.get('/', asyncHandler(async (req, res) => {
  const { q = '', season, soil, limit = 100, lang } = req.query;
  const filter = {};
  if (q) filter.$or = [
    { name: containsRegex(q) },
    { slug: containsRegex(q) },
  ];
  if (season) filter.seasons = String(season);
  if (soil) filter.soilTypes = String(soil);
  const items = await Crop.find(filter).limit(Number(limit)).lean();
  res.json({ items: items.map((it) => localize(it, lang)) });
}));

r.get('/:slug', asyncHandler(async (req, res) => {
  const item = await Crop.findOne({ slug: req.params.slug }).lean();
  if (!item) return res.status(404).json({ error: { code: 'not_found', message: 'Crop not found' } });
  res.json({ item: localize(item, req.query.lang) });
}));

export default r;
