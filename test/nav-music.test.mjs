import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, afterEach, test } from 'node:test';
import { FakeEl, installFakeDom } from './fake-dom.mjs';

installFakeDom();

const { Server } = await import('../app/js/plex/server.js');
const { initClient } = await import('../app/js/plex/client.js');
const { initMusic, music } = await import('../app/js/music/session.js');
const { openItem, openMusic, playItem, screenFor, tagLibraryRoute } = await import('../app/js/nav.js');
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
    createAudio: () => ({ open() {}, stop() {}, pause() {}, resume() {}, time: () => 0 }),
    doc: { hidden: false, addEventListener() {} },
  });
  reset();
  return calls;
}

test('the now-playing route id names the now-playing screen', () => {
  setup();
  assert.equal(screenFor({ screen: 'now-playing', item: undefined }).name, 'nowplaying');
});

test('Play on an album tile makes its queue and stays on the screen', async () => {
  const calls = setup();
  const page = router.top();
  playItem(ALBUM);
  await flush();
  assert.equal(calls.find(c => c.method === 'POST').params.uri, 'server://m1/com.plexapp.plugins.library/library/metadata/32270');
  assert.equal(router.top(), page);
  assert.equal(music.current().title, ITEM.title);
});

// A store that holds a queue entry from an earlier app run; `status` is the HTTP status of the queue read.
function storedSetup(status) {
  const calls = [];
  globalThis.fetch = async (url, init = {}) => {
    const u = new URL(String(url));
    calls.push({ method: init.method || 'GET', path: u.pathname });
    if (u.pathname === '/playQueues/55' && status === 200) {
      const reply = { playQueueID: 55, playQueueSelectedItemID: 3000, Metadata: [{ ...ITEM, playQueueItemID: 3000 }] };
      return { ok: true, text: async () => JSON.stringify({ MediaContainer: reply }) };
    }
    return { ok: false, status: 404, text: async () => '' };
  };
  const server = new Server({ uri: 'http://pms:32400', token: 'tok', name: 'pms', id: 'm1' });
  session.server = server;
  const data = { musicQueue: { queueId: 55, itemId: 3000, userId: 7, serverId: 'm1', title: ITEM.title, artist: 'A' } };
  initMusic({
    getServer: () => server,
    getUserId: () => 7,
    store: {
      get: (k, fallback) => (k in data ? data[k] : fallback),
      set(k, v) {
        if (v === undefined) delete data[k];
        else data[k] = v;
      },
    },
    createAudio: () => ({ open() {}, stop() {}, time: () => 0 }),
    doc: { hidden: false, addEventListener() {} },
  });
  reset();
  return { calls, data };
}

test('opening music with a stored queue and nothing playing resumes the queue, then opens now-playing', async () => {
  const { calls } = storedSetup(200);
  openMusic();
  await flush();
  assert.ok(calls.some(c => c.path === '/playQueues/55'));
  assert.equal(router.top().name, 'nowplaying');
});

test('opening music with a stored queue the server lost (404) clears it and stays on the page', async () => {
  const { data } = storedSetup(404);
  const page = router.top();
  openMusic();
  await flush();
  assert.equal(router.top(), page);
  assert.equal(data.musicQueue, undefined);
});

test('Enter on a station tile makes a station queue from its key and stays on the screen', async () => {
  const calls = setup();
  const page = router.top();
  openItem({ key: '/library/sections/5/stations/1', type: 'playlist', title: 'Library Radio', radio: '1' });
  await flush();
  const post = calls.find(c => c.method === 'POST');
  assert.equal(post.params.uri, 'server://m1/com.plexapp.plugins.library/library/sections/5/stations/1');
  assert.equal(router.top(), page);
});

test('Enter on a track result plays it: a queue from the track uri, on the same screen', async () => {
  const calls = setup();
  const page = router.top();
  openItem({ ratingKey: '32271', key: '/library/metadata/32271', type: 'track', title: 'Love Me Do' });
  await flush();
  const post = calls.find(c => c.method === 'POST');
  assert.equal(post.params.uri, 'server://m1/com.plexapp.plugins.library/library/metadata/32271');
  assert.equal(router.top(), page);
});

test('the tag library route opens the music screen on the item type, with the one filter', () => {
  const route = tagLibraryRoute({ key: 5, title: 'Music' }, 9, { id: 'style', key: 48476, title: 'Grunge' });
  assert.deepEqual(route, {
    screen: 'music',
    item: { type: 'artist', key: '5', title: 'Music' },
    opts: { itemType: 9, filter: { id: 'style', key: '48476', title: 'Grunge' } },
  });
  assert.equal(screenFor(route).name, 'music');
});

test('Enter on the station tile that plays pauses it, resumes it, and cancels it while the queue loads', async () => {
  setup();
  const station = { key: '/library/sections/5/stations/1', type: 'playlist', title: 'Library Radio', radio: '1' };
  openItem(station);
  assert.equal(music.state(), 'loading');
  assert.equal(music.isSource('station', station.key), true);
  openItem(station);
  assert.equal(music.state(), 'stopped');
  openItem(station);
  await flush();
  assert.equal(music.state(), 'playing');
  openItem(station);
  assert.equal(music.state(), 'paused');
  openItem(station);
  assert.equal(music.state(), 'playing');
});
