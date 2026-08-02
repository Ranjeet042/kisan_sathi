// Maps endpoint: small focused helper. Geocodes a village/district pair to a
// bbox so the client can pan/zoom Leaflet without a paid provider.

import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';
import axios from 'axios';

const r = Router();

const schema = z.object({ q: z.string().min(2) });

r.get('/geocode', asyncHandler(async (req, res) => {
  const { q } = schema.parse(req.query);
  try {
    const { data } = await axios.get('https://nominatim.openstreetmap.org/search', {
      params: { q, countrycodes: 'in', format: 'json', limit: 1 },
      headers: { 'User-Agent': 'KisanSathi/0.1 (contact@kisansathi.app)' },
      timeout: 6000,
    });
    const top = data?.[0];
    if (!top) return res.json({ result: null });
    res.json({
      result: {
        lat: Number(top.lat),
        lon: Number(top.lon),
        displayName: top.display_name,
        bbox: top.boundingbox?.map(Number),
      },
    });
  } catch (err) {
    // A geocoder outage is not the same as "no such place" — say so instead of
    // returning an empty result the client renders as a failed search.
    // eslint-disable-next-line no-console
    console.error('[maps] geocode lookup failed:', err?.message || err);
    throw new ApiError(502, 'Geocoding service is unavailable, please try again', 'geocode_unavailable');
  }
}));

export default r;
