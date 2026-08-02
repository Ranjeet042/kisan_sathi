// Tests the provider logic in services/ai/provider.js. Only exercises
// paths that fail fast (no API key configured) so this never makes a real
// network call to Gemini.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { getProvider, complete } from '../src/services/ai/provider.js';
import { ApiError } from '../src/utils/ApiError.js';

test('provider is always gemini', () => {
  assert.equal(getProvider(), 'gemini');
});

test('complete() rejects when no API key is configured', async () => {
  await assert.rejects(
    () => complete({ prompt: 'hello' }),
    (err) => {
      assert.ok(err instanceof ApiError);
      assert.equal(err.status, 501);
      assert.equal(err.code, 'ai_unavailable');
      return true;
    },
  );
});
