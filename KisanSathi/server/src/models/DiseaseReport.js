// Disease detection reports — uploaded image + AI diagnosis + treatment.
// Disease detection reports – uploaded image + AI diagnosis + treatment.

import mongoose from 'mongoose';

const DiseaseReportSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    cropSlug: { type: String, index: true },
    cropName: { type: String, default: '' }, // Normalized English crop name
    imageUrl: { type: String },
    diagnosis: {
      disease: { type: String, default: 'unknown' },
      confidence: { type: Number, default: 0 },
      healthVerdict: { type: String, default: '' }, // Severity / health status
      about: { type: String, default: '' }, // Simple farmer explanation
      symptoms: { type: [String], default: [] },
      signals: { type: [String], default: [] }, // Visual cues from photo
    },
    treatments: {
      chemical: { type: [String], default: [] },
      organic: { type: [String], default: [] },
      prevention: { type: [String], default: [] },
    },
    notes: { type: String, default: '' },
    location: {
      lat: Number,
      lon: Number,
      district: String,
      state: String,
    },
  },
  { timestamps: true },
);

export const DiseaseReport = mongoose.model('DiseaseReport', DiseaseReportSchema);