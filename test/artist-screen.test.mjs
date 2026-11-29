import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, afterEach, test } from 'node:test';
import { FakeEl, installFakeDom } from './fake-dom.mjs';

installFakeDom();

const { Server } = await import('../app/js/plex/server.js');
const { initClient } = await import('../app/js/plex/client.js');
const { initMusic } = await import('../app/js/music/session.js');
const { ArtistScreen } = await import('../app/js/screens/artist.js');
const icons = await import('../app/js/ui/icons.js');
const { session } = await import('../app/js/session.js');
const router = await import('../app/js/router.js');
const { initInput, inject } = await import('../app/js/input.js');

initClient({ store: { get: (_key, fallback) => fallback, set() {} }, device: { platform: 'Web', model: 'Browser', name: 'SamSUCKS' } });

const flush = () => new Promise(resolve => setImmediate(resolve));
const fixture = name => JSON.parse(readFileSync(new URL('./fixtures/music/' + name, import.meta.url), 'utf8'));
// One real track from the ticket 01 probe; the artist queue copies it.
const ITEM = fixture('play-queue-artist.json').MediaContainer.Metadata[0];

const ARTIST = { ratingKey: '32223', type: 'artist', title: 'The Beatles', thumb: '/library/metadata/32223/thumb/1' };
const album = (n, year) => ({
  ratingKey: String(100 + n),
  type: 'album',
  title: 'Album ' + n,
  parentTitle: 'The Beatles',
  parentRatingKey: ARTIST.ratingKey,
  year,
  thumb: '/library/metadata/' + (100 + n) + '/thumb/1',
});
const ALBUMS = [album(1, 1965), album(2, 1967), album(3, 1969)];

// Plex behind fetch: the artist's albums and a play queue for it (probe rows 2, 3).
function fakePlex() {
  const calls = [];
  const reply = mc => ({ ok: true, text: async () => JSON.stringify({ MediaContainer: mc }) });
  globalThis.fetch = async (url, init = {}) => {
    const u = new URL(String(url));
    calls.push({ method: init.method || 'GET', path: u.pathname, params: Object.fromEntries(u.searchParams) });
    if (u.pathname === '/library/metadata/' + ARTIST.ratingKey + '/children') return reply({ size: ALBUMS.length, Metadata: ALBUMS });
    if (init.method === 'POST' && u.pathname === '/playQueues') {
      const items = [{ ...ITEM, playQueueItemID: 3000 }];
      return reply({ playQueueID: 99, playQueueSelectedItemID: 3000, Metadata: items });
    }
    return { ok: false, status: 404, text: async () => '' };
  };
  return calls;
}

function startRouter() {
  const root = {
    appendChild(el) {
      el.parentNode = this;
    },
    removeChild(el) {
      el.parentNode = null;
    },
  };
  router.init(root, null);
  initInput({ document: globalThis.document, raf: cb => cb() });
}

// Playing opens now-playing, whose clock stops when its screen leaves the stack.
const reset = () => {
  startRouter();
  router.reset({ el: new FakeEl('div') });
};
afterEach(reset);
after(reset);

async function open() {
  const calls = fakePlex();
  const opened = [];
  const server = new Server({ uri: 'http://pms:32400', token: 'tok', name: 'pms', id: 'm1' });
  session.server = server;
  session.userId = 7;
  initMusic({
    getServer: () => server,
    getUserId: () => 7,
    store: { get: (_k, fallback) => fallback, set() {} },
    createAudio: () => ({ open: url => opened.push(url), stop() {}, time: () => 0 }),
    doc: { hidden: false, addEventListener() {} },
  });
  const screen = ArtistScreen(ARTIST);
  await flush();
  return { screen, calls, opened };
}

test('the artist page shows the name and the artist\'s albums as tiles reading "Artist · year"', async () => {
  const { screen, calls } = await open();
  assert.equal(screen.el.find('artist-name').textContent, 'The Beatles');
  assert.equal(calls.filter(c => c.path === '/library/metadata/32223/children').length, 1);
  const tiles = screen.el.all('tile').filter(t => t.find('tile-cap').textContent);
  assert.deepEqual(
    tiles.map(t => t.find('tile-cap').textContent + ' | ' + t.find('tile-sub').textContent),
    ['Album 1 | The Beatles · 1965', 'Album 2 | The Beatles · 1967', 'Album 3 | The Beatles · 1969'],
  );
});

test('the artist photo is requested at 360 by 360', async () => {
  const { screen } = await open();
  assert.match(screen.el.find('artist-photo').src, /width=360&height=360/);
});

test('Enter on Play all creates a queue for the artist and plays its first track', async () => {
  const { screen, calls, opened } = await open();
  const play = screen.el.find('artist-play');
  assert.deepEqual([play.getAttribute('aria-label'), play.textContent, play.innerHTML], ['Play all', '', icons.playArrow]);
  assert.equal(screen.el.find('artist-play').classList.contains('focus'), true);
  assert.equal(screen.onKey('enter'), true);
  await flush();
  const post = calls.find(c => c.method === 'POST');
  assert.equal(post.path, '/playQueues');
  assert.equal(post.params.uri, 'server://m1/com.plexapp.plugins.library/library/metadata/32223');
  assert.equal(post.params.key, undefined);
  assert.equal(post.params.shuffle, undefined);
  assert.equal(opened.length, 1);
});

test('Down moves to the albums row; Right then Enter opens the second album page; Up returns to Play all', async () => {
  const { screen } = await open();
  startRouter();
  router.reset(screen);
  inject('down');
  assert.equal(screen.el.find('artist-play').classList.contains('focus'), false);
  inject('right');
  inject('enter');
  assert.equal(router.top().name, 'album');
  assert.equal(router.top().el.find('album-title').textContent, 'Album 2');
  inject('back');
  assert.equal(router.top(), screen);
  inject('up');
  assert.equal(screen.el.find('artist-play').classList.contains('focus'), true);
});

test('Enter on Play all opens now-playing once the queue plays', async () => {
  const { screen } = await open();
  startRouter();
  router.reset(screen);
  inject('enter');
  assert.equal(router.top(), screen); // the queue is not made yet
  await flush();
  assert.equal(router.top().name, 'nowplaying');
});

test('Up on Play all is left to the app, so the chip can take focus', async () => {
  const { screen } = await open();
  assert.equal(screen.onKey('up'), false);
});
