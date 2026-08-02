// Lightweight per-route throttle for sensitive endpoints (login, chat, AI).

import rateLimit from 'express-rate-limit';

export const authLimiter = rateLimit({
  windowMs: 15 * 60_000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: { code: 'rate_limited', message: 'Too many auth attempts, slow down.' } },
});

export const chatLimiter = rateLimit({
  windowMs: 60_000,
  max: 30, // ~one question every 2s
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: { code: 'rate_limited', message: 'Too many chat requests, slow down.' } },
});

export const aiLimiter = rateLimit({
  windowMs: 60_000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: { code: 'rate_limited', message: 'Too many AI requests, slow down.' } },
});
