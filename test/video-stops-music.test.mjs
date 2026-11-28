import assert from 'node:assert/strict';
import { test } from 'node:test';
import { installFakeDom } from './fake-dom.mjs';

installFakeDom();

const { initMusic, music } = await import('../app/js/music/session.js');
const { screenFor } = await import('../app/js/nav.js');
const { session } = await import('../app/js/session.js');
const { Server } = await import('../app/js/plex/server.js');
const { initClient } = await import('../app/js/plex/client.js');

initClient({ store: { get: (_key, fallback) => fallback, set() {} }, device: { platform: 'Web', model: 'Browser', name: 'SamSUCKS' } });

const flush = () => new Promise(resolve => setImmediate(resolve));

// A queue of one track behind fetch. Every other request fails: the video never starts here.
function fakePlex() {
  const track = { playQueueItemID: 1, ratingKey: '501', title: 'Track 1', Media: [{ Part: [{ key: '/library/parts/1/file.mp3' }] }] };
  globalThis.fetch = async (url, init = {}) => {
    const u = new URL(String(url));
    if (init.method === 'POST' && u.pathname === '/playQueues') {
      return {
        ok: true,
        text: async () => JSON.stringify({ MediaContainer: { playQueueID: 5, playQueueSelectedItemID: 1, Metadata: [track] } }),
      };
    }
    return { ok: false, status: 404, text: async () => '' };
  };
}

test('opening the video player route stops music', async t => {
  t.mock.method(console, 'error', () => {});
  t.mock.method(console, 'warn', () => {});
  fakePlex();
  const server = new Server({ uri: 'http://pms:32400', token: 'tok', name: 'pms', id: 'm1' });
  session.server = server;
  let stops = 0;
  const createAudio = () => ({
    open() {},
    time: () => 0,
    stop() {
      stops++;
    },
  });
  initMusic({
    getServer: () => server,
    getUserId: () => 7,
    store: { get: (_k, f) => f, set() {} },
    createAudio,
    doc: { hidden: false, addEventListener() {} },
  });
  await music.play({ kind: 'album', item: { ratingKey: '500' } });
  assert.equal(music.current().title, 'Track 1');

  const player = screenFor({ screen: 'player', item: { type: 'movie', ratingKey: '9' }, opts: {} });
  assert.ok(player, 'the real player screen is built');
  assert.equal(music.current(), null);
  assert.equal(stops, 1);
  if (player.destroy) player.destroy();
  await flush();
});
