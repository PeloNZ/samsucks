import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { installFakeDom } from './fake-dom.mjs';

installFakeDom();

const { Server } = await import('../app/js/plex/server.js');
const { initClient } = await import('../app/js/plex/client.js');
const { initMusic, music } = await import('../app/js/music/session.js');
const { PlaylistScreen } = await import('../app/js/screens/playlist.js');
const { session } = await import('../app/js/session.js');
const icons = await import('../app/js/ui/icons.js');

initClient({ store: { get: (_key, fallback) => fallback, set() {} }, device: { platform: 'Web', model: 'Browser', name: 'SamSUCKS' } });

const flush = () => new Promise(resolve => setImmediate(resolve));
const fixture = name => JSON.parse(readFileSync(new URL('./fixtures/music/' + name, import.meta.url), 'utf8'));
// One real track from the ticket 01 probe, from the playlist queue (probe row 4); the playlist's tracks copy it.
const ITEM = fixture('play-queue-playlist.json').MediaContainer.Metadata[0];

const PLAYLIST = {
  ratingKey: '83597',
  type: 'playlist',
  playlistType: 'audio',
  title: 'Road trip',
  leafCount: 3,
  duration: 460000,
  composite: '/playlists/83597/composite/1',
};

// Tracks from different albums and artists, in playlist order.
const tracks = n =>
  Array.from({ length: n }, (_, i) => ({
    ...ITEM,
    ratingKey: String(700 + i + 1),
    key: '/library/metadata/' + (700 + i + 1),
    title: 'Song ' + (i + 1),
    index: 9 - i, // the track's number on its own album, not its place in the playlist
    grandparentTitle: 'Artist ' + (i + 1),
    duration: 153808,
    Media: [{ ...ITEM.Media[0], Part: [{ ...ITEM.Media[0].Part[0], key: '/library/parts/' + (i + 1) + '/file.mp3' }] }],
  }));

function fakePlex(list) {
  const calls = [];
  const reply = mc => ({ ok: true, text: async () => JSON.stringify({ MediaContainer: mc }) });
  globalThis.fetch = async (url, init = {}) => {
    const u = new URL(String(url));
    calls.push({ method: init.method || 'GET', path: u.pathname, params: Object.fromEntries(u.searchParams) });
    if (u.pathname === '/playlists/' + PLAYLIST.ratingKey + '/items') return reply({ size: list.length, Metadata: list });
    if (init.method === 'POST' && u.pathname === '/playQueues') {
      const items = list.map((t, i) => ({ ...t, playQueueItemID: 3000 + i }));
      const key = u.searchParams.get('key');
      const selected = (key && items.find(t => t.key === key)) || items[0];
      return reply({ playQueueID: 99, playQueueSelectedItemID: selected.playQueueItemID, Metadata: items });
    }
    return { ok: false, status: 404, text: async () => '' };
  };
  return calls;
}

async function open(list = tracks(5)) {
  const calls = fakePlex(list);
  const opened = [];
  const server = new Server({ uri: 'http://pms:32400', token: 'tok', name: 'pms', id: 'm1' });
  session.server = server;
  initMusic({
    getServer: () => server,
    getUserId: () => 7,
    store: { get: (_k, fallback) => fallback, set() {} },
    createAudio: () => ({ open: url => opened.push(url), stop() {}, pause() {}, resume() {}, time: () => 0 }),
    doc: { hidden: false, addEventListener() {} },
  });
  const screen = PlaylistScreen(PLAYLIST);
  await flush();
  return { screen, calls, opened };
}

const rowTexts = screen =>
  screen.el
    .all('track-row')
    .filter(r => r.style.visibility !== 'hidden')
    .map(r => [
      r.find('track-num').textContent,
      r.find('track-title').textContent,
      r.find('track-artist').textContent,
      r.find('track-time').textContent,
    ]);

const playing = screen =>
  screen.el
    .all('track-row')
    .filter(r => r.classList.contains('playing'))
    .map(r => r.find('track-title').textContent);

test('the playlist page shows the cover at 600 px, title, track count and tracks numbered by place with their artist', async () => {
  const { screen, calls } = await open();
  assert.match(screen.el.find('album-cover').src, /%2Fplaylists%2F83597%2Fcomposite%2F1/);
  assert.match(screen.el.find('album-cover').src, /width=600&height=600/);
  assert.equal(screen.el.find('album-title').textContent, 'Road trip');
  assert.equal(screen.el.find('album-meta').textContent, '3 tracks');
  assert.deepEqual(rowTexts(screen).slice(0, 2), [
    ['1', 'Song 1', 'Artist 1', '2:33'],
    ['2', 'Song 2', 'Artist 2', '2:33'],
  ]);
  assert.equal(calls[0].path, '/playlists/83597/items');
});

test('Enter on Play makes the queue from the playlist and marks the first track', async () => {
  const { screen, calls, opened } = await open();
  screen.onKey('enter');
  await flush();
  const post = calls.find(c => c.method === 'POST');
  assert.equal(post.params.playlistID, '83597');
  assert.equal(post.params.key, undefined);
  assert.equal(post.params.shuffle, undefined);
  assert.equal(opened.length, 1);
  assert.deepEqual(playing(screen), ['Song 1']);
});

test('Right then Enter starts a shuffled queue', async () => {
  const { screen, calls } = await open();
  screen.onKey('right');
  screen.onKey('enter');
  await flush();
  const post = calls.find(c => c.method === 'POST');
  assert.equal(post.params.playlistID, '83597');
  assert.equal(post.params.shuffle, '1');
});

test('Enter on a track plays the playlist from that track', async () => {
  const { screen, calls } = await open();
  screen.onKey('down');
  screen.onKey('down');
  screen.onKey('enter');
  await flush();
  const post = calls.find(c => c.method === 'POST');
  assert.equal(post.params.playlistID, '83597');
  assert.equal(post.params.key, '/library/metadata/702');
  assert.deepEqual(playing(screen), ['Song 2']);
});

test('a track playing from another source is not marked, though the playlist holds it', async () => {
  const { screen } = await open();
  await music.play({ kind: 'album', item: { ratingKey: '32270' } }); // its queue starts with the playlist's first song
  assert.equal(music.current().title, 'Song 1');
  assert.deepEqual(playing(screen), []);
});

const playButton = screen => {
  const b = screen.el.all('album-button')[0];
  return [b.getAttribute('aria-label'), b.innerHTML];
};
const PLAY = ['Play', icons.playArrow];
const PAUSE = ['Pause', icons.pauseBars];

test('Play shows Pause on the press while the playlist plays, toggles, and cancels a waiting play', async () => {
  const { screen } = await open();
  assert.deepEqual(playButton(screen), PLAY);
  screen.onKey('enter');
  assert.equal(music.state(), 'loading');
  assert.deepEqual(playButton(screen), PAUSE);
  screen.onKey('enter'); // Pause while the queue loads cancels the play
  assert.equal(music.state(), 'stopped');
  assert.deepEqual(playButton(screen), PLAY);
  screen.onKey('enter');
  await flush();
  assert.deepEqual(playButton(screen), PAUSE);
  screen.onKey('enter');
  assert.equal(music.state(), 'paused');
  assert.deepEqual(playButton(screen), PLAY);
  screen.onKey('enter');
  assert.equal(music.state(), 'playing');
  assert.deepEqual(playButton(screen), PAUSE);
});

test('Play shows Play while another source plays, and a press starts the playlist', async () => {
  const { screen, calls } = await open();
  await music.play({ kind: 'album', item: { ratingKey: '999', title: 'Other' } });
  assert.deepEqual(playButton(screen), PLAY);
  screen.onKey('enter');
  assert.equal(calls.filter(c => c.method === 'POST').pop().params.playlistID, '83597');
  await flush();
  assert.deepEqual(playButton(screen), PAUSE);
  music.pause();
  assert.deepEqual(playButton(screen), PLAY);
});
