// Crop catalog: seeded reference data, PLUS dynamically auto-registered
// entries when a fallback AI identifies a crop with high confidence that
// isn't in the catalog yet (see controllers/crop.controller.js).

import mongoose from 'mongoose';

const CropSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true }, // English name
    names: { type: mongoose.Schema.Types.Mixed, default: {} }, // { hi, pa, ta, ... }
    category: { type: String, enum: ['cereal', 'pulse', 'oilseed', 'vegetable', 'fruit', 'cash', 'fodder', 'spice', 'fibre'], default: 'cereal' },
    seasons: { type: [String], default: [] }, // ['kharif', 'rabi', 'zaid']
    soilTypes: { type: [String], default: [] },
    minTempC: Number,
    maxTempC: Number,
    minRainfallMm: Number,
    maxRainfallMm: Number,
    waterRequirement: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
    growthDays: Number,
    expectedYieldTonsPerHa: Number,
    description: { type: String, default: '' },
    tips: { type: [String], default: [] },
  },
  { timestamps: true },
);

export const Crop = mongoose.model('Crop', CropSchema);
