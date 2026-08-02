// Yield prediction records — historical log for the dashboard charts.

import mongoose from 'mongoose';

const YieldPredictionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    cropSlug: { type: String, required: true, index: true },
    inputs: {
      state: String,
      district: String,
      areaHectares: Number,
      soilType: String,
      season: { type: String, enum: ['kharif', 'rabi', 'zaid', 'whole_year'], default: 'kharif' },
      rainfallMm: Number,
      temperatureC: Number,
      humidity: Number,
      waterAvailability: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
    },
    prediction: {
      tonsPerHa: Number,
      totalTons: Number,
      incomeEstimateInr: Number,
      confidence: Number,
      modelVersion: String,
    },
  },
  { timestamps: true },
);

export const YieldPrediction = mongoose.model('YieldPrediction', YieldPredictionSchema);
