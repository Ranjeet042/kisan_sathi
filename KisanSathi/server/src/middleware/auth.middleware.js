// JWT auth middleware. Verifies the Bearer token and attaches the user to req.

import jwt from 'jsonwebtoken';
import { config } from '../config/env.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';

export async function authRequired(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    if (!header.startsWith('Bearer ')) {
      throw new ApiError(401, 'Missing or invalid Authorization header', 'unauthorized');
    }
    const token = header.slice(7).trim();
    const payload = jwt.verify(token, config.JWT_SECRET);
    const user = await User.findById(payload.sub).lean();
    if (!user || !user.isActive) {
      throw new ApiError(401, 'User not found or inactive', 'unauthorized');
    }
    req.user = user;
    req.userId = String(user._id);
    next();
  } catch (err) {
    next(err);
  }
}

export function authOptional(req, res, next) {
  // Best-effort: parse token if present, never fail.
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return next();
  const token = header.slice(7).trim();
  try {
    const payload = jwt.verify(token, config.JWT_SECRET);
    User.findById(payload.sub).lean()
      .then((user) => {
        if (user && user.isActive) {
          req.user = user;
          req.userId = String(user._id);
        }
        next();
      })
      .catch(() => next());
  } catch {
    next();
  }
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return next(new ApiError(401, 'Unauthorized', 'unauthorized'));
    if (!roles.includes(req.user.role)) {
      return next(new ApiError(403, 'Forbidden', 'forbidden'));
    }
    next();
  };
}
