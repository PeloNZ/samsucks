import assert from 'node:assert/strict';
import { test } from 'node:test';

// plex/client.js and platform/tizen.js read these globals while they load.
globalThis.window = {};
const mem = new Map();
globalThis.localStorage = {
  getItem: k => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => mem.set(k, String(v)),
  removeItem: k => mem.delete(k),
};
const { Server } = await import('../app/js/plex/server.js');

function fakeFetch(reply) {
  const calls = [];
  globalThis.fetch = async url => {
    calls.push(String(url));
    return reply(String(url));
  };
  return calls;
}

const server = new Server({ uri: 'http://pms:32400', token: 'tok', name: 'pms', id: 'm1' });
const item = { ratingKey: '100' };

function decision(code) {
  return { ok: true, text: async () => JSON.stringify({ MediaContainer: { generalDecisionCode: code, generalDecisionText: 'nope' } }) };
}

test('startTranscode runs /decision for the session, then returns the start.m3u8 URL', async () => {
  const calls = fakeFetch(() => decision(1000));
  const url = await server.startTranscode(item, { session: 's1', offsetMs: 90000, audioStreamID: 22 });
  assert.equal(calls.length, 1);
  assert.match(calls[0], /^http:\/\/pms:32400\/video\/:\/transcode\/universal\/decision\?/);
  assert.match(calls[0], /session=s1/);
  assert.match(url, /^http:\/\/pms:32400\/video\/:\/transcode\/universal\/start\.m3u8\?/);
  assert.match(url, /offset=90/);
});

test('startTranscode throws the server text when the decision code is 2000 or more', async () => {
  fakeFetch(() => decision(2000));
  await assert.rejects(server.startTranscode(item, { session: 's1' }), /nope/);
});

test('sidecarText throws when the server answers with an error status', async () => {
  fakeFetch(() => ({ ok: false, status: 404, text: async () => '<html>not found</html>' }));
  await assert.rejects(server.sidecarText('/library/streams/41'), /404/);
});

test('sidecarText fetches the stream file as UTF-8 text', async () => {
  const calls = fakeFetch(() => ({ ok: true, text: async () => 'subtitle body' }));
  assert.equal(await server.sidecarText('/library/streams/41'), 'subtitle body');
  assert.match(calls[0], /^http:\/\/pms:32400\/library\/streams\/41\?/);
  assert.match(calls[0], /encoding=utf-8/);
  assert.match(calls[0], /X-Plex-Token=tok/);
});
