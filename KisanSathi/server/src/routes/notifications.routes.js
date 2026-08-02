// Notifications: list, mark read, mark all read.

import { Router } from 'express';
import { authRequired } from '../middleware/auth.middleware.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { Notification } from '../models/Notification.js';

const r = Router();
r.use(authRequired);

r.get('/', asyncHandler(async (req, res) => {
  const { page = 1, limit = 50, unread } = req.query;
  const filter = { user: req.userId };
  if (unread === 'true') filter.read = false;
  const skip = (Number(page) - 1) * Number(limit);
  const [items, total, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(Number(limit)).lean(),
    Notification.countDocuments(filter),
    Notification.countDocuments({ user: req.userId, read: false }),
  ]);
  res.json({ items, total, unreadCount, page: Number(page), limit: Number(limit) });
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
