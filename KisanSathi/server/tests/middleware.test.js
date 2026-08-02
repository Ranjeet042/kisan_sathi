// Middleware unit tests using the built-in node:test runner. These cover the
// pure logic paths (no MongoDB call involved) with hand-rolled req/res mocks,
// the same pattern as tests/smoke.test.js.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { errorHandler, notFoundHandler } from '../src/middleware/error.middleware.js';
import { requireRole, authRequired, authOptional } from '../src/middleware/auth.middleware.js';
import { sanitizeMongoInput } from '../src/middleware/sanitize.middleware.js';
import { ApiError } from '../src/utils/ApiError.js';
import { containsRegex } from '../src/utils/regex.js';

function mockRes() {
  const res = {
    statusCode: null,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(payload) { this.body = payload; return this; },
  };
  return res;
}

// --- error.middleware.js ----------------------------------------------------

test('notFoundHandler forwards a 404 ApiError with method + path', () => {
  const req = { method: 'GET', originalUrl: '/api/nope' };
  let forwarded = null;
  notFoundHandler(req, {}, (err) => { forwarded = err; });
  assert.ok(forwarded instanceof ApiError);
  assert.equal(forwarded.status, 404);
  assert.match(forwarded.message, /GET \/api\/nope/);
});

test('errorHandler formats a thrown ApiError as { error }', () => {
  const res = mockRes();
  errorHandler(new ApiError(403, 'nope', 'forbidden', { reason: 'x' }), {}, res, () => {});
  assert.equal(res.statusCode, 403);
  assert.deepEqual(res.body, { error: { code: 'forbidden', message: 'nope', details: { reason: 'x' } } });
});

test('errorHandler formats a Mongoose ValidationError as 400', () => {
  const res = mockRes();
  const err = {
    name: 'ValidationError',
    errors: { phone: { message: 'Phone is required' } },
  };
  errorHandler(err, {}, res, () => {});
  assert.equal(res.statusCode, 400);
  assert.equal(res.body.error.code, 'validation_error');
  assert.deepEqual(res.body.error.details, { phone: 'Phone is required' });
});

test('errorHandler maps JsonWebTokenError to 401 invalid_token', () => {
  const res = mockRes();
  errorHandler({ name: 'JsonWebTokenError' }, {}, res, () => {});
  assert.equal(res.statusCode, 401);
  assert.equal(res.body.error.code, 'invalid_token');
});

test('errorHandler maps TokenExpiredError to 401 expired_token', () => {
  const res = mockRes();
  errorHandler({ name: 'TokenExpiredError' }, {}, res, () => {});
  assert.equal(res.statusCode, 401);
  assert.equal(res.body.error.code, 'expired_token');
});

test('errorHandler falls back to 500 internal_error for unknown errors', () => {
  const res = mockRes();
  const originalError = console.error;
  console.error = () => {}; // silence the expected [error] log for this case
  errorHandler(new Error('mystery failure'), {}, res, () => {});
  console.error = originalError;
  assert.equal(res.statusCode, 500);
  assert.equal(res.body.error.code, 'internal_error');
});

// --- auth.middleware.js ------------------------------------------------------

test('requireRole rejects when no user is attached', () => {
  const guard = requireRole('admin');
  let forwarded = null;
  guard({}, {}, (err) => { forwarded = err; });
  assert.ok(forwarded instanceof ApiError);
  assert.equal(forwarded.status, 401);
});

test('requireRole rejects a user without the required role', () => {
  const guard = requireRole('admin');
  let forwarded = null;
  guard({ user: { role: 'farmer' } }, {}, (err) => { forwarded = err; });
  assert.ok(forwarded instanceof ApiError);
  assert.equal(forwarded.status, 403);
});

test('requireRole allows a user with a matching role', () => {
  const guard = requireRole('admin', 'moderator');
  let called = false;
  guard({ user: { role: 'moderator' } }, {}, (err) => { called = err === undefined; });
  assert.equal(called, true);
});

test('authRequired rejects requests with no Authorization header', async () => {
  let forwarded = null;
  await authRequired({ headers: {} }, {}, (err) => { forwarded = err; });
  assert.ok(forwarded instanceof ApiError);
  assert.equal(forwarded.status, 401);
  assert.equal(forwarded.code, 'unauthorized');
});

test('authRequired rejects a malformed JWT without touching the database', async () => {
  let forwarded = null;
  const req = { headers: { authorization: 'Bearer not-a-real-jwt' } };
  await authRequired(req, {}, (err) => { forwarded = err; });
  // jwt.verify throws JsonWebTokenError before any User.findById call —
  // exercising this path never needs a live MongoDB connection.
  assert.ok(forwarded);
  assert.equal(forwarded.name, 'JsonWebTokenError');
});

test('authOptional proceeds with no user when no Authorization header is present', () => {
  const req = { headers: {} };
  let called = false;
  authOptional(req, {}, () => { called = true; });
  assert.equal(called, true);
  assert.equal(req.user, undefined);
});

test('authOptional proceeds with no user on a malformed token, rather than failing the request', () => {
  const req = { headers: { authorization: 'Bearer garbage' } };
  let called = false;
  authOptional(req, {}, () => { called = true; });
  assert.equal(called, true);
  assert.equal(req.user, undefined);
});

// --- sanitize.middleware.js -------------------------------------------------

test('sanitizeMongoInput strips operator and dotted keys from body, query and params', () => {
  const req = {
    body: { phone: { $ne: null }, nested: [{ 'a.b': 1, ok: 2 }] },
    query: { q: 'rice', $where: 'sleep(1000)' },
    params: { id: '123' },
  };
  let called = false;
  sanitizeMongoInput(req, {}, () => { called = true; });
  assert.equal(called, true);
  assert.deepEqual(req.body, { phone: {}, nested: [{ ok: 2 }] });
  assert.deepEqual(req.query, { q: 'rice' });
  assert.deepEqual(req.params, { id: '123' });
});

// --- utils/regex.js ---------------------------------------------------------

test('containsRegex escapes regex metacharacters in a search term', () => {
  assert.deepEqual(containsRegex('a.*(b'), { $regex: 'a\\.\\*\\(b', $options: 'i' });
});
