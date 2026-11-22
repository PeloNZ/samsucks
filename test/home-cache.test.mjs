import assert from 'node:assert/strict';
import { test } from 'node:test';

const { cacheFits } = await import('../app/js/util/home-cache.js');

const cached = { server: 'srv', user: 12, sections: [], hubs: [] };

test('a cached Home fits the same user on the same server', () => {
  assert.equal(cacheFits(cached, { server: { id: 'srv' }, userId: 12 }), true);
});

test('a cached Home never fits another user on the same server', () => {
  assert.equal(cacheFits(cached, { server: { id: 'srv' }, userId: 13 }), false);
  assert.equal(cacheFits(cached, { server: { id: 'srv' }, userId: null }), false);
});

test('a cached Home does not fit another server or an empty session', () => {
  assert.equal(cacheFits(cached, { server: { id: 'other' }, userId: 12 }), false);
  assert.equal(cacheFits(cached, { server: null, userId: 12 }), false);
  assert.equal(cacheFits(undefined, { server: { id: 'srv' }, userId: 12 }), false);
});
