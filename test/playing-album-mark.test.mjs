import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { beforeEach, test } from 'node:test';
import { installFakeDom } from './fake-dom.mjs';

installFakeDom();

const { Server } = await import('../app/js/plex/server.js');
const { initClient } = await import('../app/js/plex/client.js');
const { initMusic, music } = await import('../app/js/music/session.js');
const { session } = await import('../app/js/session.js');
const { Grid } = await import('../app/js/ui/grid.js');

initClient({ store: { get: (_key, fallback) => fallback, set() {} }, device: { platform: 'Web', model: 'Browser', name: 'SamSUCKS' } });

const fixture = name => JSON.parse(readFileSync(new URL('./fixtures/music/' + name, import.meta.url), 'utf8'));
const TRACK = fixture('play-queue-album.json').MediaContainer.Metadata[0];
const flush = () => new Promise(resolve => setImmediate(resolve));

// A music session on a fake server whose play queue holds one track from the album `albumKey`.
async function playAlbum(albumKey) {
  const reply = mc => ({ ok: true, text: async () => JSON.stringify({ MediaContainer: mc }) });
  globalThis.fetch = async (url, init = {}) => {
    const u = new URL(String(url));
    if (init.method === 'POST' && u.pathname === '/playQueues') {
      const item = { ...TRACK, parentRatingKey: albumKey };
      return reply({ playQueueID: 77, playQueueSelectedItemID: item.playQueueItemID, playQueueTotalCount: 1, Metadata: [item] });
    }
    if (u.pathname === '/audio/:/transcode/universal/decision') {
      return { ok: true, text: async () => readFileSync(new URL('./fixtures/music/transcode-decision-ok.json', import.meta.url), 'utf8') };
    }
    return { ok: true, text: async () => '' };
  };
  await music.play({ kind: 'album', item: { ratingKey: albumKey, type: 'album', title: 'x' } });
}

beforeEach(() => {
  const server = new Server({ uri: 'http://pms:32400', token: 'tok', name: 'pms', id: 'm1' });
  session.server = server;
  initMusic({
    getServer: () => server,
    getUserId: () => 7,
    store: { get: (_k, fallback) => fallback, set() {} },
    createAudio: () => ({ open() {}, stop() {}, pause() {}, resume() {}, restart() {}, seek() {}, time: () => 0 }),
    doc: { hidden: false, addEventListener() {} },
  });
});

const album = (key, title) => ({ ratingKey: key, type: 'album', title, parentTitle: 'Artist', thumb: '/t/' + key });
const ALBUMS = [album('a1', 'One'), album('a2', 'Two'), album('a3', 'Three')];

// The captions of the tiles that show the mark, in a grid or row element.
const marked = el =>
  el
    .all('tile-note')
    .filter(n => n.classList.contains('on'))
    .map(n => n.parentNode.parentNode.find('tile-cap').textContent);

function albumGrid() {
  const grid = new Grid({ kind: 'square', cols: 6, getItem: i => ALBUMS[i] });
  grid.setTotal(ALBUMS.length);
  return grid;
}

test('a grid tile of the playing album shows the mark, and the other tiles do not', async () => {
  await playAlbum('a2');
  assert.deepEqual(marked(albumGrid().el), ['Two']);
});

test('the mark stays while the album is paused, moves to the album of the next track, and goes after stop', async () => {
  const grid = albumGrid();
  assert.deepEqual(marked(grid.el), []);
  await playAlbum('a1');
  grid.markPlaying();
  assert.deepEqual(marked(grid.el), ['One']);
  music.pause();
  grid.markPlaying();
  assert.deepEqual(marked(grid.el), ['One']);
  await playAlbum('a3');
  grid.markPlaying();
  assert.deepEqual(marked(grid.el), ['Three']);
  music.stop();
  grid.markPlaying();
  assert.deepEqual(marked(grid.el), []);
});

test('only an album tile shows the mark: an artist with the same ratingKey does not', async () => {
  await playAlbum('a2');
  const items = [{ ratingKey: 'a2', type: 'artist', title: 'Same key' }];
  const grid = new Grid({ kind: 'square', cols: 6, getItem: i => items[i] });
  grid.setTotal(1);
  assert.deepEqual(marked(grid.el), []);
});

// The captions of the tiles whose mark is the pause bars, in a grid or row element.
const paused = el =>
  el
    .all('tile-note')
    .filter(n => n.classList.contains('on') && n.classList.contains('pause'))
    .map(n => n.parentNode.parentNode.find('tile-cap').textContent);

const STATIONS = [
  { type: 'playlist', radio: '1', key: '/stations/1', title: 'Library Radio', guid: 'tv.plex://station/library' },
  { type: 'playlist', radio: '1', key: '/stations/2', title: 'Deep Cuts Radio', guid: 'tv.plex://station/deep-cuts' },
];

test('a station tile of the station that plays shows the pause mark; paused, another station and stop clear it', async () => {
  await playAlbum('a1');
  const grid = new Grid({ kind: 'square', cols: 6, getItem: i => STATIONS[i] });
  grid.setTotal(STATIONS.length);
  assert.deepEqual(paused(grid.el), []);
  await music.play({ kind: 'station', item: STATIONS[1] });
  grid.markPlaying();
  assert.deepEqual(paused(grid.el), ['Deep Cuts Radio']);
  music.pause();
  grid.markPlaying();
  assert.deepEqual(paused(grid.el), []);
  music.resume();
  grid.markPlaying();
  assert.deepEqual(paused(grid.el), ['Deep Cuts Radio']);
  await music.play({ kind: 'station', item: STATIONS[0] });
  grid.markPlaying();
  assert.deepEqual(paused(grid.el), ['Library Radio']);
  music.stop();
  grid.markPlaying();
  assert.deepEqual(paused(grid.el), []);
});
