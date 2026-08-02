// JWT signing helpers. Centralized so we can later switch to RS256 or
// add a refresh-token model without touching every route.

import jwt from 'jsonwebtoken';
import { config } from '../config/env.js';

export function signToken(payload) {
  return jwt.sign(payload, config.JWT_SECRET, { expiresIn: config.JWT_EXPIRES_IN });
}

export function verifyToken(token) {
  return jwt.verify(token, config.JWT_SECRET);
}
