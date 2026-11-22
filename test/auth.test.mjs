import assert from 'node:assert/strict';
import { test } from 'node:test';

// plex.tv is the system boundary: fake fetch. The shapes come from ticket 01's live capture.
const calls = [];
let reply = null;
globalThis.fetch = async (url, opts = {}) => {
  calls.push({ url, method: opts.method || 'GET', token: opts.headers && opts.headers['X-Plex-Token'] });
  return reply;
};
const json = body => ({ ok: true, status: 200, text: async () => JSON.stringify(body) });
const xml = (status, body) => ({ ok: status < 300, status, text: async () => body });

const { initClient } = await import('../app/js/plex/client.js');
const auth = await import('../app/js/plex/auth.js');
initClient({ store: { get: (_key, fallback) => fallback, set() {} }, device: { platform: 'Web', model: 'Browser', name: 'SamSUCKS' } });

const HOME = {
  id: 1,
  name: "example's home",
  users: [
    { id: 11, uuid: 'aaaa', title: 'Parent', username: 'parent', thumb: 'https://plex.tv/users/aaaa/avatar?c=1', restricted: false, admin: true, protected: true, pin: 'HASH-1' },
    { id: 13, uuid: 'cccc', title: 'Kid B', username: null, thumb: 'https://plex.tv/users/cccc/avatar?c=1', restricted: true, admin: false, protected: false },
  ],
};

test('homeUsers lists Home users from the v2 route with the account token and drops the pin hash', async () => {
  reply = json(HOME);
  const users = await auth.homeUsers('acct');
  assert.equal(calls.at(-1).url.split('?')[0], 'https://plex.tv/api/v2/home/users');
  assert.equal(calls.at(-1).token, 'acct');
  assert.deepEqual(users, [
    { id: 11, title: 'Parent', thumb: 'https://plex.tv/users/aaaa/avatar?c=1', restricted: false, protected: true },
    { id: 13, title: 'Kid B', thumb: 'https://plex.tv/users/cccc/avatar?c=1', restricted: true, protected: false },
  ]);
  assert.ok(!JSON.stringify(users).includes('HASH-1'));
});
