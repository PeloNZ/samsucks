import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, afterEach, test } from 'node:test';
import { FakeEl, installFakeDom } from './fake-dom.mjs';

installFakeDom();

const { Server } = await import('../app/js/plex/server.js');
const { initClient } = await import('../app/js/plex/client.js');
const { initMusic } = await import('../app/js/music/session.js');
const { playItem, screenFor } = await import('../app/js/nav.js');
const { session } = await import('../app/js/session.js');
const router = await import('../app/js/router.js');

initClient({ store: { get: (_key, fallback) => fallback, set() {} }, device: { platform: 'Web', model: 'Browser', name: 'SamSUCKS' } });

const flush = () => new Promise(resolve => setImmediate(resolve));
const ITEM = JSON.parse(readFileSync(new URL('./fixtures/music/play-queue-album.json', import.meta.url), 'utf8')).MediaContainer
  .Metadata[0];
const ALBUM = { ratingKey: '32270', type: 'album', title: '1' };

// Now-playing's clock stops when its screen leaves the stack.
const reset = () => {
  router.init(new FakeEl('div'));
  router.reset({ el: new FakeEl('div') });
};
afterEach(reset);
after(reset);

function setup() {
  const calls = [];
  globalThis.fetch = async (url, init = {}) => {
    const u = new URL(String(url));
    calls.push({ method: init.method || 'GET', path: u.pathname, params: Object.fromEntries(u.searchParams) });
    if (init.method === 'POST' && u.pathname === '/playQueues') {
      const reply = { playQueueID: 99, playQueueSelectedItemID: 3000, Metadata: [{ ...ITEM, playQueueItemID: 3000 }] };
      return { ok: true, text: async () => JSON.stringify({ MediaContainer: reply }) };
    }
    return { ok: false, status: 404, text: async () => '' };
  };
  const server = new Server({ uri: 'http://pms:32400', token: 'tok', name: 'pms', id: 'm1' });
  session.server = server;
  initMusic({
    getServer: () => server,
    getUserId: () => 7,
    store: { get: (_k, fallback) => fallback, set() {} },
    createAudio: () => ({ open() {}, stop() {}, time: () => 0 }),
    doc: { hidden: false, addEventListener() {} },
  });
  reset();
  return calls;
}

test('the now-playing route id names the now-playing screen', () => {
  setup();
  assert.equal(screenFor({ screen: 'now-playing', item: undefined }).name, 'nowplaying');
});

test('Play on an album tile makes its queue and opens now-playing', async () => {
  const calls = setup();
  playItem(ALBUM);
  await flush();
  assert.equal(calls.find(c => c.method === 'POST').params.uri, 'server://m1/com.plexapp.plugins.library/library/metadata/32270');
  assert.equal(router.top().name, 'nowplaying');
});
