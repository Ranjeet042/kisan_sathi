// Chat history persistence. One document per conversation turn keyed by user.

import mongoose from 'mongoose';

const MessageSchema = new mongoose.Schema(
  {
    role: { type: String, enum: ['user', 'assistant', 'system'], required: true },
    content: { type: String, required: true },
    language: { type: String, default: 'en' },
    intent: { type: String }, // 'crop', 'disease', 'weather', ...
    context: { type: mongoose.Schema.Types.Mixed }, // weather snapshot, crop, etc.
    tokens: { type: Number, default: 0 },
  },
  { timestamps: true },
);

const ChatSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    sessionId: { type: String, required: true, index: true },
    title: { type: String, default: 'New conversation' },
    language: { type: String, default: 'en' },
    messages: { type: [MessageSchema], default: [] },
  },
  { timestamps: true },
);

ChatSchema.index({ user: 1, updatedAt: -1 });

export const Chat = mongoose.model('Chat', ChatSchema);
