// Tiny request validator. Wraps express-validator runs and returns a single
// error rather than letting validation arrays leak to the client.

import { validationResult } from 'express-validator';
import { ApiError } from '../utils/ApiError.js';

export function validate(req, res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) return next();
  const details = {};
  for (const err of result.array()) {
    details[err.path || err.param] = err.msg;
  }
  return next(new ApiError(400, 'Invalid input', 'validation_error', details));
}
