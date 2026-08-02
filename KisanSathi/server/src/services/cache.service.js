// In-memory cache wrapper. We use a simple TTL cache for weather and
// reference data. The real hot path (chat AI) goes through Gemini directly.

import NodeCache from 'node-cache';

const cache = new NodeCache({ stdTTL: 300, checkperiod: 60 });

export function initCache() {
  // eslint-disable-next-line no-console
  console.log('[cache] initialized (TTL 300s)');
}

export function get(key) {
  return cache.get(key);
}

export function set(key, value, ttlSeconds) {
  if (ttlSeconds) cache.set(key, value, ttlSeconds);
  else cache.set(key, value);
}

export function del(key) {
  cache.del(key);
}

export function wrap(key, ttlSeconds, loader) {
  const hit = cache.get(key);
  if (hit !== undefined) return Promise.resolve(hit);
  return Promise.resolve(loader()).then((value) => {
    cache.set(key, value, ttlSeconds);
    return value;
  });
}

export const _cache = cache; // for tests/admin
