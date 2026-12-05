// Marketplace routes: list, create, search, get single listing, mine.

import { Router } from 'express';
import { z } from 'zod';
import { authRequired, authOptional } from '../middleware/auth.middleware.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { Listing } from '../models/Listing.js';
import { ApiError } from '../utils/ApiError.js';
import { upload } from "../middleware/upload.middleware.js";
import { uploadImage } from '../utils/cloudinary.js';
const r = Router();

const listingSchema = z.object({
  type: z.enum(['crop', 'seed', 'fertilizer', 'equipment', 'other']),
  title: z.string().min(2).max(120),
  description: z.string().max(2000).optional().default(''),
  cropSlug: z.string().optional(),
  quantityKg: z.number().nonnegative().optional().default(0),
  unit: z.string().optional().default('kg'),
  pricePerUnit: z.number().nonnegative(),
  currency: z.string().optional().default('INR'),
  location: z.object({
    lat: z.number().optional(),
    lon: z.number().optional(),
    district: z.string().optional(),
    state: z.string().optional(),
    village: z.string().optional(),
  }).optional(),
  images: z.array(z.string()).optional().default([]),
  expiresAt: z.coerce.date().optional(),
});

r.get('/', authOptional, asyncHandler(async (req, res) => {
  const { q = '', type, district, state, near, page = 1, limit = 20 } = req.query;
  const filter = { status: 'active' };
  if (q) filter.title = { $regex: q, $options: 'i' };
  if (type) filter.type = type;
  if (district) filter['location.district'] = district;
  if (state) filter['location.state'] = state;
  if (near) {
    const [lat, lon, radiusKm = 50] = String(near).split(',').map(Number);
    if (!isNaN(lat) && !isNaN(lon)) {
      // 1 deg lat ≈ 111km. Use a coarse bounding box for the candidate list.
      const dLat = radiusKm / 111;
      const dLon = radiusKm / (111 * Math.cos((lat * Math.PI) / 180));
      filter['location.lat'] = { $gte: lat - dLat, $lte: lat + dLat };
      filter['location.lon'] = { $gte: lon - dLon, $lte: lon + dLon };
    }
  }
  const skip = (Number(page) - 1) * Number(limit);
  const [items, total] = await Promise.all([
    Listing.find(filter).sort({ createdAt: -1 }).skip(skip).limit(Number(limit)).populate('seller', 'name phone farm.district farm.state farm.village'),
    Listing.countDocuments(filter),
  ]);
  res.json({ items, total, page: Number(page), limit: Number(limit) });
}));

r.get('/mine', authRequired, asyncHandler(async (req, res) => {
  const items = await Listing.find({ seller: req.userId }).sort({ createdAt: -1 }).lean();
  res.json({ items });
}));

r.get('/:id', asyncHandler(async (req, res) => {
  const item = await Listing.findById(req.params.id).populate('seller', 'name phone language farm.district farm.state farm.village');
  if (!item) throw new ApiError(404, 'Listing not found', 'not_found');
  res.json({ item });
}));

r.post(
  '/',
  authRequired,
  upload.array('images', 5),
  asyncHandler(async (req, res) => {

    if (req.body.location) {
      try {
        req.body.location = JSON.parse(req.body.location);
      } catch {
        throw new ApiError(400, 'location must be valid JSON', 'validation_error');
      }
    }

    req.body.quantityKg = Number(req.body.quantityKg || 0);
    req.body.pricePerUnit = Number(req.body.pricePerUnit);

    const data = listingSchema.parse(req.body);

    // Upload images to Cloudinary
    if (req.files?.length) {
      console.log('[marketplace] Processing', req.files.length, 'files for upload');
      try {
        const imageUrls = await Promise.all(
          req.files.map(async (file) => {
            try {
              console.log('[marketplace] Uploading file:', file.originalname, 'size:', file.size, 'mimetype:', file.mimetype);
              const url = await uploadImage(file.buffer, 'kisansathi/marketplace');
              console.log('[marketplace] File uploaded successfully:', file.originalname, '->', url);
              return url;
            } catch (uploadError) {
              console.error('[marketplace] Image upload failed for file:', file.originalname, uploadError);
              throw uploadError;
            }
          })
        );
        data.images = imageUrls;
        console.log('[marketplace] Final image URLs:', data.images);
      } catch (error) {
        // Storing a listing with fabricated or missing image URLs silently loses
        // the seller's photos — fail the request so they can retry.
        console.error('[marketplace] Image upload error:', error);
        throw new ApiError(502, 'Could not upload listing images, please try again', 'image_upload_failed');
      }
    } else {
      console.log('[marketplace] No files provided for upload');
    }

    const item = await Listing.create({
      ...data,
      seller: req.userId,
    });

    res.status(201).json({ item });
  })
);
r.patch('/:id', authRequired, asyncHandler(async (req, res) => {
  const item = await Listing.findOne({ _id: req.params.id, seller: req.userId });
  if (!item) throw new ApiError(404, 'Listing not found', 'not_found');
  Object.assign(item, listingSchema.partial().parse(req.body));
  await item.save();
  res.json({ item });
}));

r.delete('/:id', authRequired, asyncHandler(async (req, res) => {
  const out = await Listing.deleteOne({ _id: req.params.id, seller: req.userId });
  if (!out.deletedCount) throw new ApiError(404, 'Listing not found', 'not_found');
  res.json({ ok: true });
}));

export default r;
