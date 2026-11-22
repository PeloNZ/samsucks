import assert from 'node:assert/strict';
import { test } from 'node:test';

const { initClient, clientId, identity, request } = await import('../app/js/plex/client.js');

const device = { platform: 'Samsung', model: 'Q60B', name: 'Samsung TV' };

function memoryStore(initial = {}) {
  const data = { ...initial };
  return {
    data,
    get: (key, fallback) => (key in data ? data[key] : fallback),
    set: (key, value) => {
      if (value === undefined) delete data[key];
      else data[key] = value;
    },
  };
}

// This case runs first: the module state is shared by the cases below.
test('before initClient, clientId and identity throw and request rejects', async () => {
  assert.throws(() => clientId(), /client not initialised/);
  assert.throws(() => identity(), /client not initialised/);
  await assert.rejects(() => request('http://plex/identity'), /client not initialised/);
});

test('initClient creates and saves a client ID when the store has none', () => {
  const store = memoryStore();
  initClient({ store, device });
  assert.ok(clientId().length > 0);
  assert.equal(store.data.clientId, clientId());
});

test('initClient keeps the saved client ID', () => {
  const store = memoryStore({ clientId: 'saved-id' });
  initClient({ store, device });
  assert.equal(clientId(), 'saved-id');
});

test('identity carries the client ID and the device', () => {
  initClient({ store: memoryStore({ clientId: 'abc' }), device });
  const id = identity();
  assert.equal(id['X-Plex-Client-Identifier'], 'abc');
  assert.equal(id['X-Plex-Platform'], 'Samsung');
  assert.equal(id['X-Plex-Device'], 'Q60B');
  assert.equal(id['X-Plex-Device-Name'], 'Samsung TV');
});

test('a failed request names the path and status, never the token in the URL', async () => {
  globalThis.fetch = async () => ({ ok: false, status: 401 });
  await assert.rejects(
    () => request('http://plex:32400/photo/:/transcode', { params: { 'X-Plex-Token': 'secret-token' } }),
    e => e.status === 401 && !String(e.stack).includes('secret-token'),
  );
});
