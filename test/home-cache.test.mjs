import assert from 'node:assert/strict';
import { test } from 'node:test';

const storage = new Map();
globalThis.localStorage = {
  getItem: k => (storage.has(k) ? storage.get(k) : null),
  setItem: (k, v) => storage.set(k, String(v)),
  removeItem: k => storage.delete(k),
  key: i => [...storage.keys()][i] ?? null,
  get length() {
    return storage.size;
  },
};

const { readHomeCache, writeHomeCache } = await import('../app/js/util/home-cache.js');

const sessionOf = (userId, serverId = 'srv') => ({ userId, server: serverId === null ? null : { id: serverId } });
const payload = { sections: [{ title: 'Movies' }], hubs: [{ title: 'Continue Watching' }] };

test('a user reads their own cache back, as after a second launch', () => {
  writeHomeCache(sessionOf(12), payload);
  assert.deepEqual(readHomeCache(sessionOf(12)), payload);
});

test('a cache is never read by another user on the same server', () => {
  writeHomeCache(sessionOf(12), payload);
  assert.equal(readHomeCache(sessionOf(13)), undefined);
  assert.equal(readHomeCache(sessionOf(null)), undefined);
});

test('a switch keeps the old user cache apart from the new user cache', () => {
  const other = { sections: [], hubs: [{ title: 'Kids' }] };
  writeHomeCache(sessionOf(12), payload);
  writeHomeCache(sessionOf(13), other);
  assert.deepEqual(readHomeCache(sessionOf(13)), other);
  assert.deepEqual(readHomeCache(sessionOf(12)), payload);
});

test('a cache is never read for another server or without a server', () => {
  writeHomeCache(sessionOf(12), payload);
  assert.equal(readHomeCache(sessionOf(12, 'other')), undefined);
  assert.equal(readHomeCache(sessionOf(12, null)), undefined);
});

test('a cache written by the previous version is never read', () => {
  storage.clear();
  // Previous shape: one entry under `homeCache`, tagged with server and user fields.
  storage.set('ss.homeCache', JSON.stringify({ server: 'srv', user: 12, ...payload }));
  assert.equal(readHomeCache(sessionOf(12)), undefined);
  assert.equal(readHomeCache(sessionOf(null)), undefined);
});

test('sign-out removes the account token and every Home cache', async () => {
  const { signOut } = await import('../app/js/session.js');
  storage.clear();
  storage.set('ss.token', JSON.stringify('acct'));
  storage.set('ss.homeCache', JSON.stringify(payload));
  writeHomeCache(sessionOf(12), payload);
  writeHomeCache(sessionOf(13, 'other'), payload);
  writeHomeCache(sessionOf(null), payload);
  signOut();
  assert.deepEqual([...storage.keys()], []);
});
