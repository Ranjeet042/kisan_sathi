// Central error and 404 handlers. Errors thrown from any route are normalized
// to a JSON shape that the React client can render consistently.

import { ZodError } from 'zod';
import multer from 'multer';
import { ApiError } from '../utils/ApiError.js';

function zodDetails(err) {
  const details = {};
  for (const issue of err.issues || []) {
    details[issue.path.join('.') || '_'] = issue.message;
  }
  return details;
}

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
  // Zod schema validation (routes call schema.parse directly)
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: { code: 'validation_error', message: 'Invalid input', details: zodDetails(err) },
    });
  }
  // Multer upload failures (file too large, too many files, bad field name)
  if (err instanceof multer.MulterError) {
    const status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    return res.status(status).json({
      error: { code: err.code.toLowerCase(), message: err.message, details: { field: err.field } },
    });
  }
  // Malformed JSON body (express.json parse failure)
  if (err instanceof SyntaxError && 'body' in err) {
    return res.status(400).json({ error: { code: 'invalid_json', message: 'Malformed JSON body' } });
  }
  // Mongoose bad ObjectId / cast failure
  if (err?.name === 'CastError') {
    return res.status(400).json({
      error: { code: 'invalid_id', message: `Invalid value for ${err.path}` },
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
