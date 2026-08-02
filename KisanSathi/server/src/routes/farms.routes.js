// Farme profile routes (alias for /farms to keep client API simple).
// Aliases: getFarm → /me, listFarms → /me.

import { Router } from 'express';
import { z } from 'zod';
import { authRequired } from '../middleware/auth.middleware.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { User } from '../models/User.js';
import { YieldPrediction } from '../models/YieldPrediction.js';
import { ApiError } from '../utils/ApiError.js';

const r = Router();
r.use(authRequired);

// /farms maps to the user's own farm profile (one farm per user for now).
r.get('/', asyncHandler(async (req, res) => {
  const u = await User.findById(req.userId).lean();
  if (!u) throw new ApiError(404, 'User not found', 'not_found');
  res.json({ farms: u.farm ? [{ ...u.farm, _id: u._id }] : [] });
}));

r.get('/me', asyncHandler(async (req, res) => {
  const u = await User.findById(req.userId).lean();
  if (!u) throw new ApiError(404, 'User not found', 'not_found');
  res.json({ farm: u.farm || {} });
}));

const farmSchema = z.object({
  name: z.string().optional(),
  lat: z.number().optional(),
  lon: z.number().optional(),
  state: z.string().optional(),
  district: z.string().optional(),
  village: z.string().optional(),
  areaHectares: z.number().optional(),
  soilType: z.enum(['alluvial', 'black', 'red_yellow', 'laterite', 'arid_desert', 'saline_alkaline', 'peaty_marshy', 'forest_mountain', 'unknown']).optional(),
});

r.put('/me', asyncHandler(async (req, res) => {
  const farm = farmSchema.parse(req.body);
  const u = await User.findByIdAndUpdate(req.userId, { farm }, { new: true });
  res.json({ farm: u.farm });
}));

r.get('/me/yield-history', asyncHandler(async (req, res) => {
  const items = await YieldPrediction.find({ user: req.userId }).sort({ createdAt: -1 }).limit(50).lean();
  res.json({ items });
}));

// Lets a user remove one accidentally-saved (or unwanted) yield estimate.
r.delete('/me/yield-history/:id', asyncHandler(async (req, res) => {
  const deleted = await YieldPrediction.findOneAndDelete({ _id: req.params.id, user: req.userId });
  if (!deleted) throw new ApiError(404, 'Yield estimate not found', 'not_found');
  res.json({ ok: true });
}));

export default r;