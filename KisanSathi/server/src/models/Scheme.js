// Government scheme catalog. Documented once, queried by eligibility rules.

import mongoose from 'mongoose';

const SchemeSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    names: { type: mongoose.Schema.Types.Mixed, default: {} },
    level: { type: String, enum: ['central', 'state'], default: 'central' },
    state: { type: String }, // for state schemes
    category: { type: String, enum: ['income_support', 'insurance', 'subsidy', 'loan', 'training', 'equipment', 'other'], default: 'other' },
    benefitSummary: { type: String, default: '' },
    benefits: { type: [String], default: [] },
    eligibility: {
      minAge: Number,
      maxAge: Number,
      farmerTypes: { type: [String], default: [] }, // 'small', 'marginal', 'tenant'
      maxLandHa: Number,
      states: { type: [String], default: [] }, // empty = all India
      crops: { type: [String], default: [] }, // empty = all
    },
    documents: { type: [String], default: [] },
    applyUrl: String,
    description: { type: String, default: '' },
    lastUpdated: Date,
  },
  { timestamps: true },
);

export const Scheme = mongoose.model('Scheme', SchemeSchema);
