// Unit tests for the in-memory TTL cache used by weather/reference data.

import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import { get, set, del, wrap, initCache, _cache } from '../src/services/cache.service.js';

beforeEach(() => {
  _cache.flushAll();
});

test('set/get round-trips a value', () => {
  set('k', { a: 1 });
  assert.deepEqual(get('k'), { a: 1 });
});

test('get returns undefined for an unknown key', () => {
  assert.equal(get('missing'), undefined);
});

test('del removes a cached value', () => {
  set('k', 'v');
  del('k');
  assert.equal(get('k'), undefined);
});

test('set honours an explicit TTL', () => {
  set('k', 'v', 60);
  const ttl = _cache.getTtl('k');
  assert.ok(ttl > Date.now());
});

test('wrap calls the loader once and caches the result', async () => {
  let calls = 0;
  const loader = async () => { calls += 1; return 'loaded'; };

  assert.equal(await wrap('wrapped', 60, loader), 'loaded');
  assert.equal(await wrap('wrapped', 60, loader), 'loaded');
  assert.equal(calls, 1);
});

test('wrap does not cache a rejected loader', async () => {
  await assert.rejects(wrap('boom', 60, async () => { throw new Error('nope'); }));
  assert.equal(get('boom'), undefined);
});

test('initCache does not throw', () => {
  assert.doesNotThrow(() => initCache());
});
