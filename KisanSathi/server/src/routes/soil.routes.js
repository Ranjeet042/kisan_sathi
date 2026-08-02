import { Router } from 'express';
import { authRequired } from '../middleware/auth.middleware.js';

const r = Router();

// Get soil history for the authenticated user
r.get('/history', authRequired, async (req, res) => {
  try {
    // For now, return empty array - soil reports feature not fully implemented
    res.json({ soilReports: [] });
  } catch (err) {
    console.error('[soil] Error fetching soil history:', err);
    res.status(500).json({ error: { code: 'server_error', message: 'Failed to fetch soil history' } });
  }
});

export default r;
