// Notification feed: weather alerts, scheme updates, irrigation reminders, etc.

import mongoose from 'mongoose';

const NotificationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: {
      type: String,
      enum: ['weather', 'disease', 'scheme', 'irrigation', 'market', 'system'],
      required: true,
    },
    severity: { type: String, enum: ['info', 'warning', 'critical'], default: 'info' },
    title: { type: String, required: true },
    body: { type: String, default: '' },
    data: { type: mongoose.Schema.Types.Mixed },
    read: { type: Boolean, default: false, index: true },
  },
  { timestamps: true },
);

// Auto-delete notifications after 3 days (72 hours)
NotificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: 259200 });

NotificationSchema.index({ user: 1, createdAt: -1 });

export const Notification = mongoose.model('Notification', NotificationSchema);
