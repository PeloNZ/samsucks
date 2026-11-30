import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

// Fakes for the browser globals the Music screen and its imports touch.
class FakeEl {
  setAttribute(k, v) {
    this.attrs = this.attrs || {};
    this.attrs[k] = String(v);
  }
  constructor(tag) {
    this.tag = tag;
    this.className = '';
    this.children = [];
    this.textContent = '';
    this.style = {};
    const classes = () => new Set(this.className.split(' ').filter(Boolean));
    this.classList = {
      add: c => {
        this.className = [...classes().add(c)].join(' ');
      },
      remove: c => {
        const s = classes();
        s.delete(c);
        this.className = [...s].join(' ');
      },
      toggle: (c, on) => ((on === undefined ? !classes().has(c) : on) ? this.classList.add(c) : this.classList.remove(c)),
      contains: c => classes().has(c),
    };
  }
  // Setting innerHTML replaces the content, as in a browser.
  set innerHTML(html) {
    this._html = html;
    this.children = [];
  }
  get innerHTML() {
    return this._html || '';
  }
  removeAttribute() {}
  appendChild(c) {
    this.children.push(c);
    c.parentNode = this;
    return c;
  }
  removeChild(c) {
    this.children = this.children.filter(x => x !== c);
    c.parentNode = null;
    return c;
  }
  insertBefore(c) {
    return this.appendChild(c);
  }
  getContext(kind) {
    if (kind !== '2d') return null;
    return { createImageData: () => ({ data: { set() {} } }), putImageData() {} };
  }
  all(cls, found = []) {
    if (this.classList.contains(cls)) found.push(this);
    for (const c of this.children) c.all(cls, found);
    return found;
  }
  find(cls) {
    return this.all(cls)[0] || null;
  }
}
let created = 0;
globalThis.document = {
  createElement: tag => {
    created++;
    return new FakeEl(tag);
  },
  createElementNS: (ns, tag) => {
    created++;
    return new FakeEl(tag);
  },
  body: new FakeEl('body'),
  documentElement: new FakeEl('html'),
  addEventListener() {},
};
// Covers never finish loading here: the tests look at items and text, not pictures.
globalThis.Image = class {
  decode() {
    return new Promise(() => {});
  }
};
globalThis.localStorage = {
  getItem: () => null,
  setItem() {},
  removeItem() {},
  key: () => null,
  length: 0,
};

const { MusicScreen } = await import('../app/js/screens/music.js');
const { HomeScreen } = await import('../app/js/screens/home.js');
const router = await import('../app/js/router.js');
const { initInput, inject } = await import('../app/js/input.js');
const { session } = await import('../app/js/session.js');
const { Server } = await import('../app/js/plex/server.js');
const { initClient } = await import('../app/js/plex/client.js');
const { initMusic, music } = await import('../app/js/music/session.js');
const { playAlbum } = await import('./play-album.mjs');

const flush = () => new Promise(resolve => setImmediate(resolve));
const SECTION = { key: '5', title: 'Music', type: 'artist' };

// Shapes follow the Plex API for albums and artists. Not yet checked against the user's server (ticket 01).
const album = n => ({
  ratingKey: 'al' + n,
  type: 'album',
  title: 'Album ' + n,
  parentTitle: 'Artist ' + n,
  year: 1990 + (n % 30),
  thumb: '/al/' + n,
});
const artist = n => ({ ratingKey: 'ar' + n, type: 'artist', title: 'Artist ' + n, thumb: '/ar/' + n });
const ALBUMS = Array.from({ length: 60 }, (_, i) => album(i + 1));
const ARTISTS = Array.from({ length: 40 }, (_, i) => artist(i + 1));
const playlist = n => ({ ratingKey: 'pl' + n, type: 'playlist', title: 'Playlist ' + n, composite: '/pl/' + n, leafCount: n + 3 });
const PLAYLISTS = Array.from({ length: 3 }, (_, i) => playlist(i + 1));

// The server is a fake: this seam tests the screen, not Plex.
function fakeServer() {
  const s = {
    itemCalls: [],
    playlistCalls: [],
    imageCalls: [],
    image(path, w, h) {
      s.imageCalls.push({ path, w, h });
      return 'img:' + path;
    },
    sectionHubs: () => Promise.resolve([]),
    children: () => Promise.resolve([]),
    playlists(start, size) {
      s.playlistCalls.push({ start, size });
      return Promise.resolve({ total: PLAYLISTS.length, items: PLAYLISTS.slice(start, start + size) });
    },
    filterCalls: [],
    letterCalls: [],
    filterValues(sectionId, filterId, type) {
      s.filterCalls.push({ sectionId, filterId, type });
      return Promise.resolve([
        { key: '11', title: 'Rock' },
        { key: '12', title: 'Jazz' },
      ]);
    },
    firstCharacters(sectionKey, type) {
      s.letterCalls.push({ sectionKey, type });
      return Promise.resolve([
        { title: 'A', size: 30 },
        { title: 'B', size: 30 },
      ]);
    },
    items(sectionId, start, size, options) {
      s.itemCalls.push({ sectionId, start, size, options });
      const list = options.type === 9 ? ALBUMS : ARTISTS;
      return Promise.resolve({ total: list.length, items: list.slice(start, start + size) });
    },
  };
  return s;
}

async function open(server = fakeServer(), toAlbums = true) {
  session.userId = 7;
  session.server = Object.assign(server, { id: 'srv' });
  const screen = MusicScreen(SECTION);
  await flush();
  if (toAlbums) {
    screen.onKey('up');
    screen.onKey('right');
    await flush();
    screen.onKey('down');
  }
  return { screen, server };
}

test('the Albums grid asks for albums by title: type 9, sort titleSort, in the section', async () => {
  const { server } = await open();
  assert.equal(server.itemCalls.length, 1);
  assert.equal(server.itemCalls[0].sectionId, '5');
  assert.equal(server.itemCalls[0].start, 0);
  assert.equal(server.itemCalls[0].options.type, 9);
  assert.equal(server.itemCalls[0].options.sort, 'titleSort');
});

test('an album tile reads "Artist · year" under its title', async () => {
  const { screen } = await open();
  assert.equal(screen.el.all('tile-cap')[0].textContent, 'Album 1');
  assert.equal(screen.el.all('tile-sub')[0].textContent, 'Artist 1 · 1991');
});

test('a grid row holds six tiles and covers are requested at exactly 240 by 240', async () => {
  const { screen, server } = await open();
  assert.equal(screen.el.find('grid-row').children.filter(c => c.classList.contains('tile')).length, 6);
  assert.ok(server.imageCalls.length > 0);
  assert.ok(server.imageCalls.every(c => c.w === 240 && c.h === 240));
});

test('a count line shows how many albums the section holds', async () => {
  const { screen } = await open();
  assert.equal(screen.el.find('lib-count').textContent, '60 albums');
});

const tabState = screen => screen.el.all('music-tab').map(t => [t.textContent, t.classList.contains('on'), t.classList.contains('focus')]);

test('Up from the first row focuses the tab bar; Right switches to Artists and asks for type 8', async () => {
  const { screen, server } = await open();
  screen.onKey('up');
  assert.deepEqual(tabState(screen), [
    ['Discover', false, false],
    ['Albums', true, true],
    ['Artists', false, false],
    ['Playlists', false, false],
  ]);
  screen.onKey('right');
  await flush();
  assert.deepEqual(tabState(screen), [
    ['Discover', false, false],
    ['Albums', false, false],
    ['Artists', true, true],
    ['Playlists', false, false],
  ]);
  const call = server.itemCalls[server.itemCalls.length - 1];
  assert.equal(call.options.type, 8);
  assert.equal(call.options.sort, 'titleSort');
  assert.equal(call.start, 0);
  assert.equal(screen.el.find('lib-count').textContent, '40 artists');
  assert.equal(screen.el.all('tile-cap')[0].textContent, 'Artist 1');
});

test('Right twice from Albums opens Playlists: audio playlists from page 0, counted, with covers and track counts', async () => {
  const { screen, server } = await open();
  screen.onKey('up');
  screen.onKey('right');
  screen.onKey('right');
  await flush();
  assert.deepEqual(
    tabState(screen).map(t => t[1]),
    [false, false, false, true],
  );
  assert.deepEqual(server.playlistCalls, [{ start: 0, size: 140 }]);
  assert.equal(screen.el.find('lib-count').textContent, '3 playlists');
  assert.equal(screen.el.all('tile-cap')[0].textContent, 'Playlist 1');
  assert.equal(screen.el.all('tile-sub')[0].textContent, '4 tracks');
  assert.ok(server.imageCalls.some(c => c.path === '/pl/1' && c.w === 240 && c.h === 240));
});

test('Enter on a playlist opens the playlist page', async () => {
  startRouter();
  const { screen } = await open();
  router.reset(screen);
  inject('up');
  inject('right');
  inject('right');
  await flush();
  inject('down');
  inject('enter');
  assert.equal(router.top().name, 'playlist');
});

test('Down from the tab bar returns to the grid; Right on Playlists stays put', async () => {
  const { screen, server } = await open();
  screen.onKey('up');
  screen.onKey('left');
  await flush();
  assert.equal(tabState(screen)[0][1], true, 'on Discover');
  const calls = server.itemCalls.length;
  screen.onKey('right');
  screen.onKey('right');
  await flush();
  screen.onKey('right');
  await flush();
  screen.onKey('right');
  assert.equal(tabState(screen)[3][1], true, 'on Playlists');
  assert.equal(server.itemCalls.length, calls + 2, 'one page for Albums, one for Artists');
  assert.equal(server.playlistCalls.length, 1, 'one page for Playlists, none for the edge keys');
  screen.onKey('down');
  assert.deepEqual(
    tabState(screen).map(t => t[2]),
    [false, false, false, false],
  );
});

test('Back is not handled at the top of the grid or in the tab bar, so the router goes back', async () => {
  const { screen } = await open();
  assert.equal(screen.onKey('back'), false);
  screen.onKey('up');
  assert.equal(screen.onKey('back'), false);
});

test('Back from deep in the grid returns to the first item', async () => {
  const { screen } = await open();
  for (let i = 0; i < 4; i++) screen.onKey('down');
  assert.equal(screen.onKey('back'), true);
  assert.equal(screen.onKey('back'), false);
});

test('scrolling the grid and switching tabs create no DOM node', async () => {
  const { screen, server } = await open();
  const before = created;
  for (let i = 0; i < 9; i++) screen.onKey('down');
  await flush();
  screen.onKey('up');
  for (let i = 0; i < 9; i++) screen.onKey('up');
  screen.onKey('right');
  await flush();
  for (let i = 0; i < 5; i++) screen.onKey('down');
  await flush();
  assert.ok(server.itemCalls.some(c => c.options.type === 8));
  assert.equal(created, before);
});

test('a page that arrives after a tab switch is ignored', async () => {
  const server = fakeServer();
  let late;
  const first = server.items;
  server.items = (...args) => {
    if (args[3].type === 9 && !late) {
      late = first(...args);
      return new Promise(resolve => setImmediate(() => resolve(late)));
    }
    return first(...args);
  };
  const { screen } = await open(server, false);
  screen.onKey('up');
  screen.onKey('right');
  screen.onKey('right');
  await flush();
  await flush();
  assert.equal(screen.el.find('lib-count').textContent, '40 artists');
  assert.equal(screen.el.all('tile-cap')[0].textContent, 'Artist 1');
});

test('Up from the second row moves to the first row; only Up from the first row enters the tab bar', async () => {
  const { screen } = await open();
  screen.onKey('down');
  screen.onKey('up');
  assert.equal(tabState(screen)[1][2], false, 'still in the grid');
  screen.onKey('up');
  assert.equal(tabState(screen)[1][2], true, 'now in the tab bar');
});

// A router over a fake root, driven by the same path as a real key press.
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
const isShown = screen => !screen.el.classList.contains('hidden');

test('Music in the Home top bar opens the Music tab; Back returns to the main Home', async () => {
  startRouter();
  const server = Object.assign(fakeServer(), { sections: () => Promise.resolve([SECTION]), hubs: () => Promise.resolve([]) });
  session.userId = 7;
  session.server = Object.assign(server, { id: 'srv' });
  const home = HomeScreen();
  router.reset(home);
  await flush();
  assert.equal(home.el.all('nav-item')[0].children[0].textContent, 'Music');
  inject('up'); // no rows: the top bar takes focus, on Music
  inject('enter');
  await flush();
  const music = router.top();
  assert.equal(music.name, 'music');
  assert.equal(isShown(home), false);
  assert.equal(isShown(music), true);
  assert.equal(tabState(music)[0][1], true, 'the tab opens on Discover');
  assert.equal(server.itemCalls.length, 0);

  inject('back');
  assert.equal(router.top(), home);
  assert.equal(isShown(home), true);
  assert.equal(home.el.parentNode !== null, true);
  assert.equal(music.el.parentNode, null, 'the Music screen is gone');
});

test('Enter on an album opens the album page', async () => {
  startRouter();
  const { screen } = await open();
  router.reset(screen);
  inject('enter');
  assert.equal(router.top().name, 'album');
});

test('Enter on an artist opens the artist page', async () => {
  startRouter();
  const { screen } = await open();
  router.reset(screen);
  inject('up');
  inject('right');
  await flush();
  inject('down');
  inject('enter');
  assert.equal(router.top().name, 'artist');
});

test('the tile ring shows only while the grid has focus', async () => {
  const { screen } = await open();
  const ring = screen.el.find('ring');
  assert.equal(ring.classList.contains('on'), true);
  screen.onKey('up');
  assert.equal(ring.classList.contains('on'), false, 'the tab bar has focus');
  screen.onKey('down');
  assert.equal(ring.classList.contains('on'), true);
});

test('the count line empties when the tab changes, until the new tab answers', async () => {
  const server = fakeServer();
  const { screen } = await open(server);
  server.items = () => new Promise(() => {});
  screen.onKey('up');
  screen.onKey('right');
  assert.equal(screen.el.find('lib-count').textContent, '');
});

test('the tab bar passes on keys it does not use', async () => {
  const { screen } = await open();
  screen.onKey('up');
  // Up passes on to the chip (ticket 11). The colour keys act on Albums (ticket 21); see the tests below.
  for (const action of ['play', 'pageup', 'pagedown', 'enter', 'back', 'up']) assert.equal(screen.onKey(action), false, action);
  for (const action of ['left', 'right', 'down']) assert.equal(screen.onKey(action), true, action);
});

// Discover: the hubs the server sends for the section, minus station and mix hubs.
// The context strings are unverified (ticket 01); the filter is isStationHub in features/music.js.
// Hand-written, from the Plex hub shape (ticket 01 has not checked it against a server).
const HUBS = JSON.parse(readFileSync(new URL('./fixtures/music/section-hubs.json', import.meta.url), 'utf8')).MediaContainer.Hub;

// The hubs without the station hub, for the tests about album rows.
const ALBUM_HUBS = HUBS.filter(hub => hub.context !== 'hub.music.stations');

function discoverServer(hubs = HUBS) {
  const server = fakeServer();
  server.hubCalls = [];
  server.sectionHubs = (id, options) => {
    server.hubCalls.push([id, options]);
    return Promise.resolve(hubs);
  };
  return server;
}

test('the tabs are Discover, Albums, Artists and Playlists, and the tab opens on Discover', async () => {
  const { screen } = await open(discoverServer(), false);
  assert.deepEqual(tabState(screen), [
    ['Discover', true, false],
    ['Albums', false, false],
    ['Artists', false, false],
    ['Playlists', false, false],
  ]);
});

test('Discover asks the server for the section hubs with the station hub, and for no grid page', async () => {
  const { server } = await open(discoverServer(), false);
  assert.deepEqual(server.hubCalls, [['5', { stations: true }]]);
  assert.equal(server.itemCalls.length, 0);
});

test('Discover opens with the Stations row, then the other hubs in server order; mix and empty hubs are absent', async () => {
  const { screen } = await open(discoverServer(), false);
  assert.deepEqual(
    screen.el.all('row-title').map(t => t.textContent),
    ['Stations', 'Recently Added', 'Recently Played', 'Popular'],
  );
});

test('the Stations row holds the radio stations only, not Mix Builders', async () => {
  // The Mix Builder item is invented: none was seen on a real server (probe.md row 12).
  const hubs = HUBS.map(hub =>
    hub.context === 'hub.music.stations'
      ? { ...hub, Metadata: [...hub.Metadata, { key: '/library/sections/5/stations/9', type: 'playlist', title: 'Mix Builder' }] }
      : hub,
  );
  const { screen } = await open(discoverServer(hubs), false);
  const stationRow = screen.el.all('row')[0];
  assert.deepEqual(
    stationRow
      .all('tile-cap')
      .map(c => c.textContent)
      .filter(Boolean),
    HUBS.find(hub => hub.context === 'hub.music.stations').Metadata.map(m => m.title),
  );
});

test('with no station hub, Discover has no Stations row', async () => {
  const { screen } = await open(discoverServer(ALBUM_HUBS), false);
  assert.equal(screen.el.all('row-title')[0].textContent, 'Recently Added');
});

test('Discover tiles are square with the album subtitle "Artist · year"', async () => {
  const { screen } = await open(discoverServer(ALBUM_HUBS), false);
  assert.notEqual(screen.el.find('tile-square'), null);
  assert.equal(screen.el.find('music-rows').all('tile-sub')[0].textContent, 'Test Artist One · 1997');
});

test('Down and Up move between Discover rows; Up from the first row enters the tab bar', async () => {
  const { screen } = await open(discoverServer(ALBUM_HUBS), false);
  const active = () => screen.el.all('row').map(r => r.classList.contains('active'));
  assert.deepEqual(active(), [true, false, false]);
  screen.onKey('down');
  assert.deepEqual(active(), [false, true, false]);
  screen.onKey('up');
  screen.onKey('up');
  assert.equal(tabState(screen)[0][2], true);
  screen.onKey('down');
  assert.deepEqual(active(), [true, false, false]);
});

test('Enter on an album tile in Discover opens the album page', async () => {
  startRouter();
  const { screen } = await open(discoverServer(ALBUM_HUBS), false);
  router.reset(screen);
  inject('enter');
  assert.equal(router.top().name, 'album');
});

test('Right in the tab bar from Discover opens Albums with its grid', async () => {
  const { screen, server } = await open(discoverServer(), false);
  screen.onKey('up');
  screen.onKey('right');
  await flush();
  assert.equal(server.itemCalls[0].options.type, 9);
  assert.equal(screen.el.find('lib-count').textContent, '60 albums');
});

test('Discover shows no row when the section has no hubs', async () => {
  const { screen } = await open(discoverServer([]), false);
  assert.equal(screen.el.all('row').length, 0);
});

test('with no Discover row to focus, the tab bar has focus', async () => {
  const { screen } = await open(discoverServer([]), false);
  assert.equal(tabState(screen)[0][2], true);
});

test('when the hubs request fails, the tab bar has focus', async t => {
  t.mock.method(console, 'error', () => {});
  const server = discoverServer();
  server.sectionHubs = () => Promise.reject(new Error('500'));
  const { screen } = await open(server, false);
  assert.equal(tabState(screen)[0][2], true);
});

test('Up on the tab bar is left to the app, so the chip can take focus', async () => {
  const { screen } = await open();
  screen.onKey('up');
  assert.equal(screen.onKey('up'), false);
});

// Ticket 21: the Albums and Artists tabs sort and filter like a Movies or TV library, each with its own saved view.
const lastItems = server => server.itemCalls[server.itemCalls.length - 1].options;
const ARTIST_SORT = 'artist.titleSort,album.titleSort,album.index,album.id,album.originallyAvailableAt';

test('yellow, green and blue do nothing on Discover, and Discover shows no key hint', async () => {
  const { screen } = await open(discoverServer(ALBUM_HUBS), false);
  for (const key of ['yellow', 'green', 'blue']) assert.equal(screen.onKey(key), false, key);
  assert.equal(screen.el.find('lib-hint').innerHTML, '');
});

test('on Albums the hint shows the colour keys; yellow cycles the sort and green flips it, and each reload asks again', async () => {
  const { screen, server } = await open();
  assert.match(screen.el.find('lib-hint').innerHTML, /Sort.*Direction.*Filters.*CH/);
  assert.equal(screen.el.find('lib-sort').textContent, 'A–Z ▲');
  assert.equal(screen.onKey('yellow'), true);
  await flush();
  assert.deepEqual(lastItems(server), { sort: ARTIST_SORT, type: 9 });
  assert.equal(screen.el.find('lib-sort').textContent, 'Artist ▲');
  screen.onKey('green');
  await flush();
  assert.equal(lastItems(server).sort, 'artist.titleSort:desc,album.titleSort,album.index,album.id,album.originallyAvailableAt');
});

test('a sort change on Albums leaves Artists on A–Z ascending', async () => {
  const { screen, server } = await open();
  screen.onKey('yellow');
  await flush();
  screen.onKey('up'); // the tab bar
  screen.onKey('right'); // Artists
  await flush();
  assert.deepEqual(lastItems(server), { sort: 'titleSort', type: 8 });
  assert.equal(screen.el.find('lib-sort').textContent, 'A–Z ▲');
});

test('each tab restores its own saved view on its first items request', async () => {
  const saved = {
    'ss.lib.7.srv.5.9': JSON.stringify({ v: 1, sort: 'addedAt', desc: true, filters: { genre: { key: '11', title: 'Rock' } } }),
  };
  const plain = globalThis.localStorage;
  globalThis.localStorage = {
    ...plain,
    getItem: k => (k in saved ? saved[k] : null),
    setItem(k, v) {
      saved[k] = v;
    },
  };
  try {
    const { screen, server } = await open();
    assert.deepEqual(server.itemCalls[0].options, { sort: 'addedAt:desc', genre: '11', type: 9 });
    screen.onKey('up');
    screen.onKey('right');
    await flush();
    assert.deepEqual(lastItems(server), { sort: 'titleSort', type: 8 });
  } finally {
    globalThis.localStorage = plain;
  }
});

test('blue opens the panel on Albums; each value list request carries type 9; a genre closes into one request', async () => {
  const { screen, server } = await open();
  const calls = server.itemCalls.length;
  assert.equal(screen.onKey('blue'), true);
  await flush();
  assert.deepEqual(
    server.filterCalls.map(c => [c.sectionId, c.filterId, c.type]),
    [
      ['5', 'genre', 9],
      ['5', 'style', 9],
      ['5', 'mood', 9],
      ['5', 'decade', 9],
    ],
  );
  assert.equal(screen.el.find('lib-panel').all('lib-row')[0].textContent, 'Genre: Any');
  screen.onKey('right'); // Rock
  screen.onKey('back');
  await flush();
  assert.equal(server.itemCalls.length, calls + 1);
  assert.deepEqual(lastItems(server), { sort: 'titleSort', genre: '11', type: 9 });
  assert.equal(screen.el.find('lib-active').textContent, 'Rock');
});

test('CH on Albums jumps by letter from the album letter index, and by page in any other order', async () => {
  const { screen, server } = await open();
  assert.deepEqual(server.letterCalls, [{ sectionKey: '5', type: 9 }]);
  screen.onKey('pagedown');
  assert.equal(screen.el.find('lib-focus').textContent, 'B');
});

test('a reload and moves in the panel create no DOM node', async () => {
  const { screen } = await open();
  screen.onKey('yellow');
  await flush();
  const before = created;
  screen.onKey('yellow');
  await flush();
  screen.onKey('blue');
  await flush();
  screen.onKey('down');
  screen.onKey('right');
  screen.onKey('up');
  assert.equal(created, before);
});

test('a CH letter leaves the focus line when the view changes', async () => {
  const { screen } = await open();
  screen.onKey('pagedown');
  assert.equal(screen.el.find('lib-focus').textContent, 'B');
  screen.onKey('yellow');
  await flush();
  assert.equal(screen.el.find('lib-focus').textContent, '');
});

test('Left on the Discover tab opens Home at once, and Back on Home leaves no Music screen behind', async () => {
  startRouter();
  const server = Object.assign(discoverServer([]), { sections: () => Promise.resolve([SECTION]), hubs: () => Promise.resolve([]) });
  session.userId = 7;
  session.server = Object.assign(server, { id: 'srv' });
  const earlier = { name: 'earlier', el: new FakeEl('div') };
  router.reset(earlier);
  const music = MusicScreen(SECTION);
  router.push(music);
  await flush();
  assert.equal(tabState(music)[0][2], true, 'no Discover row: the tab bar has focus');
  inject('left');
  await flush();
  assert.equal(router.top().name, 'home');
  assert.equal(music.el.parentNode, null, 'the Music screen is gone');
  assert.equal(earlier.el.parentNode, null, 'the stack was reset');
});

test('Left inside a Discover row moves through the row and keeps the Music screen', async () => {
  startRouter();
  session.userId = 7;
  session.server = Object.assign(discoverServer(), { id: 'srv' });
  const music = MusicScreen(SECTION);
  router.reset(music);
  await flush();
  inject('right');
  inject('left');
  assert.equal(router.top(), music);
});

// The music session behind the facade, on a fake audio player; playAlbum plays through it.
function startMusic() {
  initClient({ store: { get: (_key, fallback) => fallback, set() {} }, device: { platform: 'Web', model: 'Browser', name: 'SamSUCKS' } });
  const server = new Server({ uri: 'http://pms:32400', token: 'tok', name: 'pms', id: 'm1' });
  initMusic({
    getServer: () => server,
    getUserId: () => 7,
    store: { get: (_k, fallback) => fallback, set() {} },
    createAudio: () => ({ open() {}, stop() {}, pause() {}, resume() {}, restart() {}, seek() {}, time: () => 0 }),
    doc: { hidden: false, addEventListener() {} },
  });
}
const noteTitles = screen =>
  screen.el
    .all('tile-note')
    .filter(n => n.classList.contains('on'))
    .map(n => n.parentNode.parentNode.find('tile-cap').textContent);

test('the Albums grid shows the note mark on the playing album: a tile that binds later shows it, a change updates it, Stop takes it away', async () => {
  startMusic();
  await playAlbum(music, 'al2');
  const { screen } = await open();
  assert.deepEqual(noteTitles(screen), ['Album 2']);
  await playAlbum(music, 'al5');
  assert.deepEqual(noteTitles(screen), ['Album 5']);
  music.pause();
  assert.deepEqual(noteTitles(screen), ['Album 5']);
  music.stop();
  assert.deepEqual(noteTitles(screen), []);
});

test('Discover rows show the note mark on the playing album, and a destroyed screen stops listening', async () => {
  startMusic();
  const server = fakeServer();
  server.sectionHubs = () => Promise.resolve([{ title: 'Recently added', context: 'hub.music.recent', Metadata: ALBUMS.slice(0, 4) }]);
  const { screen } = await open(server, false);
  assert.deepEqual(noteTitles(screen), []);
  await playAlbum(music, 'al3');
  assert.deepEqual(noteTitles(screen), ['Album 3']);
  screen.destroy();
  await playAlbum(music, 'al4');
  assert.deepEqual(noteTitles(screen), ['Album 3']);
});
