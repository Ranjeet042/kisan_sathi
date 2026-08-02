// Marketplace listings: crops for sale, seeds, fertilizers, equipment.

import mongoose from 'mongoose';

const ListingSchema = new mongoose.Schema(
  {
    seller: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: { type: String, enum: ['crop', 'seed', 'fertilizer', 'equipment', 'other'], required: true, index: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    cropSlug: { type: String, index: true },
    quantityKg: { type: Number, default: 0 },
    unit: { type: String, default: 'kg' },
    pricePerUnit: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'INR' },
    location: {
      lat: Number,
      lon: Number,
      district: String,
      state: String,
      village: String,
    },
    images: { type: [String], default: [] },
    status: { type: String, enum: ['active', 'sold', 'paused', 'expired'], default: 'active', index: true },
    expiresAt: Date,
  },
  { timestamps: true },
);

ListingSchema.index({ 'location.district': 1, type: 1, status: 1 });

export const Listing = mongoose.model('Listing', ListingSchema);
