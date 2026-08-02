// Unit tests for the shared list-pagination helper, with a fake mongoose
// model — same hand-rolled mock style as tests/middleware.test.js.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { paginate, parsePagination } from '../src/utils/pagination.js';

function mockModel(items) {
  const calls = {};
  const query = {
    sort(v) { calls.sort = v; return this; },
    skip(v) { calls.skip = v; return this; },
    limit(v) { calls.limit = v; return this; },
    lean() { calls.lean = true; return this; },
    then(resolve, reject) { return Promise.resolve(items).then(resolve, reject); },
  };
  return {
    calls,
    find(filter) { calls.filter = filter; return query; },
    countDocuments(filter) { calls.countFilter = filter; return Promise.resolve(items.length); },
  };
}

test('parsePagination defaults to page 1 and the given default limit', () => {
  assert.deepEqual(parsePagination({}, { defaultLimit: 50 }), { page: 1, limit: 50, skip: 0 });
});

test('parsePagination converts query strings and derives skip', () => {
  assert.deepEqual(parsePagination({ page: '3', limit: '10' }), { page: 3, limit: 10, skip: 20 });
});

test('paginate returns items with their total, page and limit', async () => {
  const Model = mockModel([{ id: 1 }, { id: 2 }]);
  const result = await paginate(Model, { user: 'u1' }, parsePagination({ page: '2', limit: '2' }));
  assert.deepEqual(result, { items: [{ id: 1 }, { id: 2 }], total: 2, page: 2, limit: 2 });
  assert.deepEqual(Model.calls.filter, { user: 'u1' });
  assert.equal(Model.calls.skip, 2);
  assert.equal(Model.calls.limit, 2);
  assert.deepEqual(Model.calls.sort, { createdAt: -1 });
});

test('paginate applies the refine hook and a custom sort', async () => {
  const Model = mockModel([]);
  await paginate(Model, {}, { ...parsePagination({}), sort: { name: 1 }, refine: (q) => q.lean() });
  assert.deepEqual(Model.calls.sort, { name: 1 });
  assert.equal(Model.calls.lean, true);
});
