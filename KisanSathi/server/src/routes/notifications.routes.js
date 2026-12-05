// Notifications: list, mark read, mark all read.

import { Router } from 'express';
import { authRequired } from '../middleware/auth.middleware.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { Notification } from '../models/Notification.js';
import { paginate, parsePagination } from '../utils/pagination.js';

const r = Router();
r.use(authRequired);

r.get('/', asyncHandler(async (req, res) => {
  const { unread } = req.query;
  const filter = { user: req.userId };
  if (unread === 'true') filter.read = false;
  const [{ items, total, page, limit }, unreadCount] = await Promise.all([
    paginate(Notification, filter, {
      ...parsePagination(req.query, { defaultLimit: 50 }),
      refine: (q) => q.lean(),
    }),
    Notification.countDocuments({ user: req.userId, read: false }),
  ]);
  res.json({ items, total, unreadCount, page, limit });
}));

r.post('/:id/read', asyncHandler(async (req, res) => {
  const n = await Notification.findOneAndUpdate(
    { _id: req.params.id, user: req.userId },
    { read: true },
    { new: true },
  );
  if (!n) return res.status(404).json({ error: { code: 'not_found', message: 'Notification not found' } });
  res.json({ notification: n });
}));

r.post('/read-all', asyncHandler(async (req, res) => {
  const out = await Notification.updateMany({ user: req.userId, read: false }, { read: true });
  res.json({ ok: true, modified: out.modifiedCount });
}));

export default r;
