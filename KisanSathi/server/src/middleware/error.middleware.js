// Central error and 404 handlers. Errors thrown from any route are normalized
// to a JSON shape that the React client can render consistently.

import { ApiError } from '../utils/ApiError.js';

export function notFoundHandler(req, res, next) {
  next(new ApiError(404, `Not found: ${req.method} ${req.originalUrl}`));
}

export function errorHandler(err, req, res, next) {
  // eslint-disable-line no-unused-vars
  if (err instanceof ApiError) {
    return res.status(err.status).json({
      error: { code: err.code, message: err.message, details: err.details },
    });
  }
  // Mongoose validation
  if (err?.name === 'ValidationError') {
    return res.status(400).json({
      error: {
        code: 'validation_error',
        message: 'Invalid input',
        details: Object.fromEntries(
          Object.entries(err.errors).map(([k, v]) => [k, v.message]),
        ),
      },
    });
  }
  // JWT errors
  if (err?.name === 'JsonWebTokenError') {
    return res.status(401).json({ error: { code: 'invalid_token', message: 'Invalid token' } });
  }
  if (err?.name === 'TokenExpiredError') {
    return res.status(401).json({ error: { code: 'expired_token', message: 'Token expired' } });
  }
  // Fallback
  // eslint-disable-next-line no-console
  console.error('[error]', err);
  res.status(500).json({ error: { code: 'internal_error', message: 'Internal server error' } });
}
