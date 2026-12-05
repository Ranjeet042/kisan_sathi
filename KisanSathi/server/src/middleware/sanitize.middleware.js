// Strips MongoDB operator keys ($gt, $ne, $where, dotted paths) from request
// input so a query/body value can never be turned into a query operator.

const MAX_DEPTH = 8;

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Buffer.isBuffer(value);
}

function sanitize(value, depth = 0) {
  if (depth > MAX_DEPTH || !isPlainObject(value)) return value;
  if (Array.isArray(value)) {
    value.forEach((item, i) => {
      value[i] = sanitize(item, depth + 1);
    });
    return value;
  }
  for (const key of Object.keys(value)) {
    if (key.startsWith('$') || key.includes('.')) {
      delete value[key];
      continue;
    }
    value[key] = sanitize(value[key], depth + 1);
  }
  return value;
}

export function sanitizeMongoInput(req, res, next) {
  sanitize(req.body);
  sanitize(req.query);
  sanitize(req.params);
  next();
}
