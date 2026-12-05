// Unit tests for JWT signing/verification helpers.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';

import { signToken, verifyToken } from '../src/services/token.service.js';
import { config } from '../src/config/env.js';

test('signToken produces a token verifyToken can read back', () => {
  const token = signToken({ sub: 'user-1', role: 'farmer' });
  const decoded = verifyToken(token);
  assert.equal(decoded.sub, 'user-1');
  assert.equal(decoded.role, 'farmer');
  assert.ok(decoded.exp > decoded.iat);
});

test('verifyToken rejects a token signed with a different secret', () => {
  const foreign = jwt.sign({ sub: 'user-1' }, 'some-other-secret-value', { expiresIn: '1h' });
  assert.throws(() => verifyToken(foreign), /invalid signature/);
});

test('verifyToken rejects an expired token', () => {
  const expired = jwt.sign({ sub: 'user-1' }, config.JWT_SECRET, { expiresIn: -10 });
  assert.throws(() => verifyToken(expired), { name: 'TokenExpiredError' });
});

test('verifyToken rejects a malformed token', () => {
  assert.throws(() => verifyToken('not-a-jwt'), { name: 'JsonWebTokenError' });
});
