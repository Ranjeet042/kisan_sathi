// Chat controller: send a message, get AI answer, persist, return history.

import { z } from 'zod';
import { Chat } from '../models/Chat.js';
import { chatAnswer, detectLanguage } from '../services/ai.service.js';
import { getWeather } from '../services/weather.service.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { isSupportedLang } from '../utils/languages.js';

const sendSchema = z.object({
 sessionId: z.string().nullish(),
  message: z.string().min(1).max(2000),
  language: z.string().refine(isSupportedLang).optional(),
  context: z.object({
    cropSlug: z.string().optional(),
    lat: z.number().optional(),
    lon: z.number().optional(),
    intent: z.string().optional(),
  }).optional(),
});

export const send = asyncHandler(async (req, res) => {
  const body = sendSchema.parse(req.body);

  // Auto-detect language if not provided.
  let language = body.language;
  if (!language) {
    try { language = (await detectLanguage(body.message)) || 'en'; } catch { language = 'en'; }
    if (!isSupportedLang(language)) language = 'en';
  }

  // Find or create the conversation.
  let chat = body.sessionId
    ? await Chat.findOne({ _id: body.sessionId, user: req.userId })
    : null;
  if (!chat) {
    chat = await Chat.create({
      user: req.userId,
      sessionId: body.sessionId || String(Date.now()),
      language,
      messages: [],
    });
  }

  // Build the AI context from the last 6 turns.
  const recent = chat.messages.slice(-6).map((m) => ({ role: m.role, content: m.content }));
  const ctx = { ...(body.context || {}), farmer: { id: req.userId } };

  // If the client sent coordinates, ground any weather-related answer in
  // real data instead of letting the model guess/hallucinate it.
  if (body.context?.lat != null && body.context?.lon != null) {
    try {
      const wx = await getWeather(body.context.lat, body.context.lon);
      ctx.liveWeather = { current: wx.current, next24h: wx.forecast?.slice(0, 8) };
    } catch { /* weather service down — proceed without it */ }
  }

  const answer = await chatAnswer({
    question: body.message,
    language,
    context: { history: recent, ...ctx },
  });

  chat.messages.push({ role: 'user', content: body.message, language });
  chat.messages.push({ role: 'assistant', content: answer, language, intent: body.context?.intent });
  chat.language = language;
  if (chat.messages.length === 2) chat.title = body.message.slice(0, 60);
  await chat.save();

  res.json({
    sessionId: chat._id,
    reply: answer,
    language,
    title: chat.title,
  });
});

export const history = asyncHandler(async (req, res) => {
  const { page = 1, limit = 20 } = req.query;
  const skip = (Number(page) - 1) * Number(limit);
  const [items, total] = await Promise.all([
    Chat.find({ user: req.userId }).sort({ updatedAt: -1 }).skip(skip).limit(Number(limit)).lean(),
    Chat.countDocuments({ user: req.userId }),
  ]);
  res.json({ items, total, page: Number(page), limit: Number(limit) });
});

export const getSession = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const chat = await Chat.findOne({ _id: id, user: req.userId }).lean();
  if (!chat) throw new ApiError(404, 'Chat not found', 'not_found');
  res.json({ chat });
});

export const deleteSession = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const out = await Chat.deleteOne({ _id: id, user: req.userId });
  if (!out.deletedCount) throw new ApiError(404, 'Chat not found', 'not_found');
  res.json({ ok: true });
});