import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FakeEl, installFakeDom } from './fake-dom.mjs';

installFakeDom();

const { initMusic, music } = await import('../app/js/music/session.js');
const { screenFor } = await import('../app/js/nav.js');
const { session } = await import('../app/js/session.js');
const { Server } = await import('../app/js/plex/server.js');
const { initClient } = await import('../app/js/plex/client.js');
const { createMusicKeys } = await import('../app/js/music/keys.js');
const router = await import('../app/js/router.js');
const { initInput, inject } = await import('../app/js/input.js');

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

// Starts a one-track album on the app's music session. `audio.calls` records what reaches the audio player.
async function startMusic(t) {
  t.mock.method(console, 'error', () => {});
  t.mock.method(console, 'warn', () => {});
  fakePlex();
  const server = new Server({ uri: 'http://pms:32400', token: 'tok', name: 'pms', id: 'm1' });
  session.server = server;
  const audio = { stops: 0, calls: [] };
  initMusic({
    getServer: () => server,
    getUserId: () => 7,
    store: { get: (_k, f) => f, set() {} },
    createAudio: () => ({
      open() {},
      time: () => 0,
      stop: () => audio.stops++,
      pause: () => audio.calls.push('pause'),
      resume: () => audio.calls.push('resume'),
      seek: ms => audio.calls.push('seek ' + ms),
      restart: () => audio.calls.push('restart'),
    }),
    doc: { hidden: false, addEventListener() {} },
  });
  await music.play({ kind: 'album', item: { ratingKey: '500' } });
  assert.equal(music.current().title, 'Track 1');
  return audio;
}

test('opening the video player route stops music', async t => {
  const audio = await startMusic(t);
  const player = screenFor({ screen: 'player', item: { type: 'movie', ratingKey: '9' }, opts: {} });
  assert.ok(player, 'the real player screen is built');
  assert.equal(music.current(), null);
  assert.equal(audio.stops, 1);
  if (player.destroy) player.destroy();
  await flush();
});

test('media keys while a video plays go to the video screen and never act on music', async t => {
  const audio = await startMusic(t);
  const player = screenFor({ screen: 'player', item: { type: 'movie', ratingKey: '9' }, opts: {} });
  const seen = [];
  // Stands in for the video screen's key handler.
  const video = {
    el: new FakeEl('div'),
    onKey(action) {
      seen.push(action);
      return true;
    },
  };
  router.init(new FakeEl('div'), null, createMusicKeys(music, router.top).onKey);
  initInput({ document: globalThis.document, raf: cb => cb() });
  router.reset(video);
  for (const action of ['playpause', 'ff', 'rw', 'nexttrack', 'prevtrack']) inject(action);
  assert.deepEqual(seen, ['playpause', 'ff', 'rw', 'nexttrack', 'prevtrack']);
  assert.deepEqual(audio.calls, []);
  if (player.destroy) player.destroy();
  await flush();
});

test('the player screen owns the media keys', async t => {
  await startMusic(t);
  const player = screenFor({ screen: 'player', item: { type: 'movie', ratingKey: '9' }, opts: {} });
  assert.equal(player.ownsMediaKeys, true);
  if (player.destroy) player.destroy();
  await flush();
});
