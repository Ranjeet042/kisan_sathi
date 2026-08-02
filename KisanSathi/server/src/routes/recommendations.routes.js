// Crop recommendation: rule-based filter first, then AI to rank/explain.

import { Router } from 'express';
import { z } from 'zod';
import { authOptional } from '../middleware/auth.middleware.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { Crop } from '../models/Crop.js';
import { YieldPrediction } from '../models/YieldPrediction.js';
import { recommendCrops } from '../services/ai.service.js';
import { predictYieldML } from '../services/ai/ml.client.js';
import { isSupportedLang } from '../utils/languages.js';

const r = Router();

const recommendSchema = z.object({
  soilType: z.string(),
  district: z.string().optional().default(''),
  season: z.string(),
  tempC: z.coerce.number(),
  rainfallMm: z.coerce.number(),
  humidity: z.coerce.number().optional().default(60),
  water: z.enum(['low', 'medium', 'high']).default('medium'),
  language: z.string().refine(isSupportedLang).optional().default('en'),
});

r.post('/recommend', authOptional, asyncHandler(async (req, res) => {
  const input = recommendSchema.parse(req.body);
  // First filter candidates from the catalog.
  const candidates = await Crop.find({
    soilTypes: input.soilType,
    seasons: input.season,
    minTempC: { $lte: input.tempC },
    maxTempC: { $gte: input.tempC },
    minRainfallMm: { $lte: input.rainfallMm },
    maxRainfallMm: { $gte: input.rainfallMm },
  }).lean();

  // Always try the AI to enrich (give it a small candidate set).
  let aiList = [];
  try {
    aiList = await recommendCrops(input);
  } catch { /* fall through to rule-based */ }

  // Merge: prefer AI explanations, fall back to candidate crops.
  const merged = [];
  const seen = new Set();
  for (const a of aiList) {
    const slug = (a.slug || '').toLowerCase();
    const cat = candidates.find((c) => c.slug === slug);
    merged.push({
      slug,
      name: a.name || cat?.name || slug,
      reason: a.reason || '',
      score: typeof a.score === 'number' ? a.score : 80,
      category: cat?.category || 'cereal',
      growthDays: cat?.growthDays,
    });
    seen.add(slug);
  }
  for (const c of candidates) {
    if (seen.has(c.slug)) continue;
    merged.push({
      slug: c.slug,
      name: c.name,
      reason: c.description || 'Suitable based on soil/season/temperature/rainfall.',
      score: 70,
      category: c.category,
      growthDays: c.growthDays,
    });
  }
  res.json({ recommendations: merged.slice(0, 5), modelVersion: 'v1' });
}));

const predictSchema = z.object({
  cropSlug: z.string(),
  areaHectares: z.coerce.number().positive(),
  soilType: z.string(),
  season: z.string(),
  rainfallMm: z.coerce.number(),
  temperatureC: z.coerce.number(),
  humidity: z.coerce.number(),
  waterAvailability: z.enum(['low', 'medium', 'high']).default('medium'),
  state: z.string().optional().default(''),
  district: z.string().optional().default(''),
  marketPricePerKg: z.coerce.number().optional().default(20),
});

r.post('/predict', authOptional, asyncHandler(async (req, res) => {
  const input = predictSchema.parse(req.body);
  const crop = await Crop.findOne({ slug: input.cropSlug }).lean();
  if (!crop) return res.status(404).json({ error: { code: 'not_found', message: 'Unknown crop' } });

  // Prefer the trained ML service (server/../ml); fall back to an in-process
  // heuristic estimate if it's unreachable so this endpoint never hard-fails.
  let result;
  try {
    const ml = await predictYieldML({
      cropCategory: crop.category,
      soilType: input.soilType,
      season: input.season,
      temperatureC: input.temperatureC,
      rainfallMm: input.rainfallMm,
      humidity: input.humidity,
      waterAvailability: input.waterAvailability,
      areaHectares: input.areaHectares,
      baseYieldTonsPerHa: crop.expectedYieldTonsPerHa,
    });
    result = {
      tonsPerHa: ml.tonsPerHa,
      totalTons: ml.totalTons,
      incomeEstimateInr: Math.round(ml.totalTons * 1000 * input.marketPricePerKg),
      confidence: ml.confidence,
      modelVersion: ml.modelVersion,
    };
  } catch {
    // Heuristic ML-style estimate (fallback when the ML service is offline).
    const base = crop.expectedYieldTonsPerHa || 2.5;
    const tempFit = 1 - Math.min(0.5, Math.abs(((input.temperatureC - ((crop.minTempC + crop.maxTempC) / 2)) || 0) / 30));
    const rainFit = 1 - Math.min(0.5, Math.abs(((input.rainfallMm - ((crop.minRainfallMm + crop.maxRainfallMm) / 2)) || 0) / 2000));
    const waterFit = input.waterAvailability === crop.waterRequirement ? 1 : 0.85;
    const tonsPerHa = Number((base * tempFit * rainFit * waterFit).toFixed(3));
    const totalTons = Number((tonsPerHa * input.areaHectares).toFixed(3));
    const incomeEstimateInr = Math.round(totalTons * 1000 * input.marketPricePerKg);
    result = { tonsPerHa, totalTons, incomeEstimateInr, confidence: 0.75, modelVersion: 'heuristic-fallback-v1' };
  }

  if (req.userId) {
    await YieldPrediction.create({
      user: req.userId,
      cropSlug: input.cropSlug,
      inputs: input,
      prediction: result,
    });
  }
  res.json({ prediction: result, crop: { slug: crop.slug, name: crop.name, expectedYieldTonsPerHa: crop.expectedYieldTonsPerHa } });
}));

export default r;
