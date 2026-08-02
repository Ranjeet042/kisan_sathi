// Lightweight integration tests using the built-in node:test runner.
// These do not need MongoDB; they exercise pure modules (utils, services with mocks).

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { ApiError } from '../src/utils/ApiError.js';
import { asyncHandler } from '../src/utils/asyncHandler.js';
import { isSupportedLang, SUPPORTED_LANGUAGES } from '../src/utils/languages.js';

test('ApiError carries status, code, details', () => {
  const e = new ApiError(418, 'teapot', 'teapot_error', { a: 1 });
  assert.equal(e.status, 418);
  assert.equal(e.code, 'teapot_error');
  assert.deepEqual(e.details, { a: 1 });
});

test('asyncHandler resolves rejected promises to next()', async () => {
  const fail = asyncHandler(async () => { throw new Error('boom'); });
  let captured = null;
  await new Promise((resolve) => {
    fail({}, {}, (err) => { captured = err; resolve(); });
  });
  assert.equal(captured.message, 'boom');
});

test('language support list includes Hindi, Punjabi, English', () => {
  const codes = SUPPORTED_LANGUAGES.map((l) => l.code);
  assert.ok(codes.includes('en'));
  assert.ok(codes.includes('hi'));
  assert.ok(codes.includes('pa'));
  assert.equal(isSupportedLang('en'), true);
  assert.equal(isSupportedLang('xx'), false);
});
