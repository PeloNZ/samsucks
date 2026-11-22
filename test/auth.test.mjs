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
    {
      id: 11,
      uuid: 'aaaa',
      title: 'Parent',
      username: 'parent',
      thumb: 'https://plex.tv/users/aaaa/avatar?c=1',
      restricted: false,
      admin: true,
      protected: true,
      pin: 'HASH-1',
    },
    {
      id: 13,
      uuid: 'cccc',
      title: 'Kid B',
      username: null,
      thumb: 'https://plex.tv/users/cccc/avatar?c=1',
      restricted: true,
      admin: false,
      protected: false,
    },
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

// Root <user> tag from ticket 01. Child elements hold decoy tokens that must be ignored.
const SWITCH_XML = `<?xml version="1.0" encoding="UTF-8"?>
<user id="13" uuid="cccc" title="Kid &amp; Co &gt;" thumb="https://plex.tv/users/cccc/avatar?c=1"
      authenticationToken="USER-TOKEN" authToken="USER-TOKEN" restricted="1" home="1">
  <subscription active="0"><feature id="home"/></subscription>
  <providers><provider authenticationToken="DECOY-1"/></providers>
  <authentication-token>DECOY-2</authentication-token>
</user>`;

test('switchUser posts to the v1 route with the account token and reads the root authenticationToken', async () => {
  reply = xml(201, SWITCH_XML);
  const token = await auth.switchUser(13, undefined, 'acct');
  const call = calls.at(-1);
  assert.equal(call.url.split('?')[0], 'https://plex.tv/api/home/users/13/switch');
  assert.equal(call.method, 'POST');
  assert.equal(call.token, 'acct');
  assert.equal(token, 'USER-TOKEN');
});

test('switchUser sends the PIN in the query string, and no PIN when there is none', async () => {
  reply = xml(201, SWITCH_XML);
  await auth.switchUser(13, '1234', 'acct');
  assert.equal(new URL(calls.at(-1).url).searchParams.get('pin'), '1234');
  await auth.switchUser(13, undefined, 'acct');
  assert.equal(new URL(calls.at(-1).url).searchParams.has('pin'), false);
});

test('a wrong PIN (401) rejects with status 401 and the error text holds no PIN', async () => {
  reply = xml(401, '<Response code="401" status="Invalid PIN"/>');
  await assert.rejects(auth.switchUser(13, '9876', 'acct'), e => e.status === 401 && !e.message.includes('9876'));
});

test('switchUser rejects with the HTTP status when plex.tv refuses', async () => {
  reply = xml(429, '{"errors":[{"code":1003,"status":429}]}');
  await assert.rejects(auth.switchUser(13, undefined, 'acct'), e => e.status === 429);
});

test('switchUser rejects when the answer has no user token', async () => {
  reply = xml(201, '<user id="13"/>');
  await assert.rejects(auth.switchUser(13, undefined, 'acct'), /token/i);
});

test('rootAttributes reads the root element even when its tag has an attribute without a value', async () => {
  const { rootAttributes } = await import('../app/js/plex/xml.js');
  const root = rootAttributes('<user authenticationToken="ROOT" home><provider authenticationToken="DECOY"/></user>');
  assert.equal(root.authenticationToken, 'ROOT');
});
