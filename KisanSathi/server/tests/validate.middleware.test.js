// Unit tests for the express-validator wrapper: it must collapse the raw
// validator array into a single ApiError with a field -> message map.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { body, validationResult } from 'express-validator';

import { validate } from '../src/middleware/validate.middleware.js';
import { ApiError } from '../src/utils/ApiError.js';

// Runs express-validator chains against a mock request so `validate` sees a
// real validation result, exactly as it would inside a route.
async function runChains(chains, reqBody) {
  const req = { body: reqBody, query: {}, params: {}, headers: {}, cookies: {} };
  for (const chain of chains) await chain.run(req);
  return req;
}

test('passes through when there are no validation errors', async () => {
  const req = await runChains([body('phone').isLength({ min: 10 })], { phone: '9876543210' });
  let calledWith = 'not-called';
  validate(req, {}, (err) => { calledWith = err; });
  assert.equal(calledWith, undefined);
  assert.ok(validationResult(req).isEmpty());
});

test('forwards a 400 ApiError with a field -> message map', async () => {
  const chains = [
    body('phone').isLength({ min: 10 }).withMessage('Phone must be 10 digits'),
    body('password').isLength({ min: 8 }).withMessage('Password too short'),
  ];
  const req = await runChains(chains, { phone: '123', password: 'x' });

  let forwarded = null;
  validate(req, {}, (err) => { forwarded = err; });

  assert.ok(forwarded instanceof ApiError);
  assert.equal(forwarded.status, 400);
  assert.equal(forwarded.code, 'validation_error');
  assert.deepEqual(forwarded.details, {
    phone: 'Phone must be 10 digits',
    password: 'Password too short',
  });
});

test('keeps the last message when one field fails several rules', async () => {
  const chains = [
    body('phone').isNumeric().withMessage('Phone must be numeric'),
    body('phone').isLength({ min: 10 }).withMessage('Phone must be 10 digits'),
  ];
  const req = await runChains(chains, { phone: 'abc' });

  let forwarded = null;
  validate(req, {}, (err) => { forwarded = err; });

  assert.deepEqual(Object.keys(forwarded.details), ['phone']);
  assert.equal(forwarded.details.phone, 'Phone must be 10 digits');
});
