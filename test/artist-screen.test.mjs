import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, afterEach, test } from 'node:test';
import { FakeEl, installFakeDom } from './fake-dom.mjs';

const dom = installFakeDom();

const { Server } = await import('../app/js/plex/server.js');
const { initClient } = await import('../app/js/plex/client.js');
const { initMusic } = await import('../app/js/music/session.js');
const { ArtistScreen } = await import('../app/js/screens/artist.js');
const icons = await import('../app/js/ui/icons.js');
const { session } = await import('../app/js/session.js');
const router = await import('../app/js/router.js');
const { initInput, inject } = await import('../app/js/input.js');
const { currentColors } = await import('../app/js/ui/backdrop.js');

initClient({ store: { get: (_key, fallback) => fallback, set() {} }, device: { platform: 'Web', model: 'Browser', name: 'SamSUCKS' } });

const flush = () => new Promise(resolve => setImmediate(resolve));
const fixture = name => JSON.parse(readFileSync(new URL('./fixtures/music/' + name, import.meta.url), 'utf8'));
// One real track from the ticket 01 probe; the artist queue copies it.
const ITEM = fixture('play-queue-artist.json').MediaContainer.Metadata[0];

const FX = 'artist-album/';
const SP = { ratingKey: '30087', type: 'artist', title: 'Smashing Pumpkins', thumb: '/library/metadata/30087/thumb/1795836640' };
const CW = { ratingKey: '26788', type: 'artist', title: 'Chelsea Wolfe', thumb: '/library/metadata/26788/thumb/1' };
const AG = { ratingKey: '21776', type: 'artist', title: 'AGONICA', thumb: '' };
const SLUG = { 30087: 'smashing-pumpkins', 26788: 'chelsea-wolfe', 21776: 'agonica', 25444: 'black-sabbath' };
const SP_STATION = 'server://m1/com.plexapp.plugins.library/library/metadata/30087/station/c7b035bc-683e-4f0b-af01-976266cd0386?type=10';

// Plex behind fetch, answering with the ticket 01 probe responses (test/fixtures/music/README.md).
// `gates` maps a path to a promise that the answer waits for.
function fakePlex(gates = {}) {
  const calls = [];
  const reply = mc => ({ ok: true, text: async () => JSON.stringify({ MediaContainer: mc }) });
  globalThis.fetch = async (url, init = {}) => {
    const u = new URL(String(url));
    const params = Object.fromEntries(u.searchParams);
    calls.push({ method: init.method || 'GET', path: u.pathname, params });
    if (init.method === 'POST' && u.pathname === '/playQueues') {
      const items = [{ ...ITEM, playQueueItemID: 3000 }];
      return reply({ playQueueID: 99, playQueueSelectedItemID: 3000, Metadata: items });
    }
    let body = null;
    const detail = u.pathname.match(/^\/library\/metadata\/(\d+)$/);
    if (detail && SLUG[detail[1]]) body = fixture(FX + SLUG[detail[1]] + '-detail.json');
    if (u.pathname === '/library/sections/5/all' && params.type === '9' && SLUG[params['artist.id']])
      body = fixture(FX + SLUG[params['artist.id']] + '-albums.json');
    if (!body) return { ok: false, status: 404, text: async () => '' };
    if (gates[u.pathname]) await gates[u.pathname];
    return reply(body.MediaContainer);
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

async function open(artist = SP, { gates, timers } = {}) {
  const calls = fakePlex(gates);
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
  const screen = ArtistScreen(artist, { timers });
  await flush();
  return { screen, calls, opened };
}

const focused = screen =>
  screen.el
    .all('focus')
    .map(e => e.getAttribute('aria-label'))
    .join();
const post = calls => calls.find(c => c.method === 'POST');

test('the artist photo is requested at 360 by 360', async () => {
  const { screen } = await open();
  assert.match(screen.el.find('artist-photo').src, /width=360&height=360/);
});

test('focus opens on Play; Enter creates a queue for the artist and plays its first track', async () => {
  const { screen, calls, opened } = await open();
  const play = screen.el.find('artist-play');
  assert.deepEqual([play.getAttribute('aria-label'), play.textContent, play.innerHTML], ['Play', '', icons.playArrow]);
  assert.equal(focused(screen), 'Play');
  assert.equal(screen.onKey('enter'), true);
  await flush();
  assert.equal(post(calls).path, '/playQueues');
  assert.equal(post(calls).params.uri, 'server://m1/com.plexapp.plugins.library/library/metadata/30087');
  assert.equal(post(calls).params.key, undefined);
  assert.equal(post(calls).params.shuffle, undefined);
  assert.equal(opened.length, 1);
});

test('Shuffle, right of Play, plays the artist shuffled', async () => {
  const { screen, calls } = await open();
  assert.equal(screen.onKey('right'), true);
  assert.equal(focused(screen), 'Shuffle');
  screen.onKey('enter');
  await flush();
  assert.equal(post(calls).params.uri, 'server://m1/com.plexapp.plugins.library/library/metadata/30087');
  assert.equal(post(calls).params.shuffle, '1');
});

test('Radio shows when the detail has a station and plays that station key', async () => {
  const { screen, calls } = await open(SP);
  screen.onKey('right');
  screen.onKey('right');
  assert.equal(focused(screen), 'Radio');
  screen.onKey('right'); // no wrap, no move
  assert.equal(focused(screen), 'Radio');
  screen.onKey('enter');
  await flush();
  assert.equal(post(calls).params.uri, SP_STATION);
});

test('with no station there is no Radio button and Right stops at Shuffle', async () => {
  const { screen } = await open(CW);
  assert.equal(screen.el.all('artist-radio').filter(e => !e.classList.contains('hidden')).length, 0);
  screen.onKey('right');
  screen.onKey('right');
  assert.equal(focused(screen), 'Shuffle');
});

test('Up on Play is left to the app, so the chip can take focus', async () => {
  const { screen } = await open();
  assert.equal(screen.onKey('up'), false);
});

test('genre and country show under the name when the detail has them', async () => {
  const { screen } = await open(SP);
  assert.equal(screen.el.find('artist-facts').textContent, 'Pop/Rock · United States of America');
});

test('an artist the server has no genre or country for shows no facts line', async () => {
  const { screen } = await open(AG);
  assert.equal(screen.el.find('artist-facts').textContent, '');
});

test("the page background takes the artist's UltraBlurColors", async () => {
  await open(SP);
  assert.deepEqual(currentColors(), { topLeft: '072b60', topRight: '102f6d', bottomRight: '2b255b', bottomLeft: '15337d' });
});

test('an artist with no colours (AGONICA) takes the colours of its first album', async () => {
  await open(AG);
  assert.deepEqual(currentColors(), { topLeft: '1f1e1e', topRight: '973b3e', bottomRight: '923f45', bottomLeft: '4c4b50' });
});

// The screen on top of a base screen, so Back has somewhere to go.
function onRouter(screen) {
  startRouter();
  const base = { el: new FakeEl('div') };
  router.reset(base);
  router.push(screen);
  return base;
}

test('Down from Play reaches the Albums tab, Down again reaches the content, Up walks back; the last Up is left to the chip', async () => {
  const { screen } = await open();
  onRouter(screen);
  inject('down');
  assert.equal(focused(screen), 'Albums');
  assert.equal(screen.el.classList.contains('in-content'), false);
  inject('down');
  assert.equal(focused(screen), '');
  assert.equal(screen.el.classList.contains('in-content'), true);
  inject('up');
  assert.equal(focused(screen), 'Albums');
  inject('up');
  assert.equal(focused(screen), 'Play');
  assert.equal(screen.onKey('up'), false);
});

test('Back leaves the screen from the hero, the tab and the content, without scrolling to the top first', async () => {
  for (const downs of [0, 1, 2]) {
    const { screen } = await open();
    const base = onRouter(screen);
    for (let i = 0; i < downs; i++) inject('down');
    inject('back');
    assert.equal(router.top(), base, 'after ' + downs + ' Down');
  }
});

const BS = { ratingKey: '25444', type: 'artist', title: 'Black Sabbath', thumb: '/library/metadata/25444/thumb/1' };

test('the Albums tab lists every album as a tile; OK on the second opens its album page', async () => {
  const { screen } = await open(SP);
  const albums = fixture(FX + 'smashing-pumpkins-albums.json').MediaContainer.Metadata;
  const tiles = screen.el.all('tile').filter(t => t.find('tile-cap').textContent);
  assert.deepEqual(
    tiles.slice(0, 2).map(t => t.find('tile-cap').textContent),
    [albums[0].title, albums[1].title],
  );
  onRouter(screen);
  inject('down');
  inject('down');
  inject('right');
  inject('enter');
  assert.equal(router.top().name, 'album');
  assert.equal(router.top().el.find('album-title').textContent, albums[1].title);
});

test('Down through 100 albums moves the grid by transform and creates no DOM node', async () => {
  const { screen } = await open(BS);
  onRouter(screen);
  inject('down');
  inject('down');
  const track = screen.el.find('grid-track');
  const before = track.style.transform;
  const made = dom.created();
  for (let i = 0; i < 6; i++) inject('down'); // six rows of six
  assert.notEqual(track.style.transform, before);
  assert.match(track.style.transform, /^translateY\(-\d+px\)$/);
  assert.equal(dom.created(), made);
});

// Timers that run only when the test says so.
function fakeTimers() {
  const pending = new Map();
  let next = 1;
  return {
    now: () => 0,
    setTimeout: (fn, ms) => {
      pending.set(next, { fn, ms });
      return next++;
    },
    clearTimeout: id => pending.delete(id),
    ms: () => [...pending.values()].map(t => t.ms),
    fire: () => {
      for (const t of pending.values()) t.fn();
    },
  };
}

test('a part that takes 100 ms shows a loader, then fades in when its data lands', async () => {
  let release;
  const gate = new Promise(resolve => {
    release = resolve;
  });
  const timers = fakeTimers();
  const { screen } = await open(SP, { gates: { '/library/sections/5/all': gate }, timers });
  const loader = screen.el.find('albums-loader');
  const grid = screen.el.find('grid');
  assert.equal(timers.ms().includes(100), true);
  assert.equal(loader.classList.contains('on'), false); // under 100 ms: nothing shows yet
  timers.fire();
  assert.equal(loader.classList.contains('on'), true);
  assert.equal(grid.classList.contains('on'), false);
  release();
  await flush();
  assert.equal(loader.classList.contains('on'), false);
  assert.equal(grid.classList.contains('on'), true);
});

test('a part that arrives before 100 ms never shows its loader', async () => {
  const timers = fakeTimers();
  const { screen } = await open(SP, { timers });
  timers.fire(); // whatever is still pending
  assert.equal(screen.el.find('albums-loader').classList.contains('on'), false);
  assert.equal(screen.el.find('artist-facts').classList.contains('on'), true);
});

test('colours that arrive after the user left the page do not repaint the background', async () => {
  let release;
  const gate = new Promise(resolve => {
    release = resolve;
  });
  const { screen } = await open(BS, { gates: { '/library/metadata/25444': gate } });
  onRouter(screen);
  const before = currentColors();
  inject('back');
  release();
  await flush();
  assert.deepEqual(currentColors(), before);
  assert.equal(before, null); // the page has no colours of its own yet
});

test('with the section id on the item, the albums load without waiting for the detail', async () => {
  let release;
  const gate = new Promise(resolve => {
    release = resolve;
  });
  const { screen } = await open({ ...SP, librarySectionID: 5 }, { gates: { '/library/metadata/30087': gate } });
  const titles = screen.el
    .all('tile')
    .map(t => t.find('tile-cap').textContent)
    .filter(Boolean);
  assert.equal(titles.length > 0, true);
  release();
  await flush();
});
