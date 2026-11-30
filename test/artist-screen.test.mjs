import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, afterEach, test } from 'node:test';
import { FakeEl, installFakeDom } from './fake-dom.mjs';

const dom = installFakeDom();

const { Server } = await import('../app/js/plex/server.js');
const { initClient } = await import('../app/js/plex/client.js');
const { initMusic, music } = await import('../app/js/music/session.js');
const { playAlbum } = await import('./play-album.mjs');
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
// The fake server numbers its format and subformat tags this far from the recorded ids, so nothing can rely on a recorded id.
const ID_SHIFT = 1000;
const SP_STATION = 'server://m1/com.plexapp.plugins.library/library/metadata/30087/station/c7b035bc-683e-4f0b-af01-976266cd0386?type=10';

// When set, the artist detail's station carries this `ratingKey`, as well as its `key`.
let stationRatingKey = null;

// Plex behind fetch, answering with the ticket 01 probe responses (test/fixtures/music/README.md).
// `gates` maps a path to a promise that the answer waits for.
// `fail` lists paths that answer 500.
function fakePlex(gates = {}, fail = []) {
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
    if (detail && stationRatingKey && body.MediaContainer.Metadata[0].Stations) body.MediaContainer.Metadata[0].Stations.Metadata[0].ratingKey = stationRatingKey;
    const tagList = u.pathname.match(/^\/library\/sections\/5\/(format|subformat)$/);
    if (tagList && params.type === '9') {
      body = fixture(FX + 'tags-' + tagList[1] + '.json');
      body.MediaContainer.Directory.forEach(d => {
        d.key = String(Number(d.key) + ID_SHIFT);
      });
    }
    if (u.pathname === '/library/sections/5/all' && params.type === '9' && SLUG[params['artist.id']]) {
      const kind = params.format ? 'format' : params.subformat ? 'subformat' : '';
      if (!kind) body = fixture(FX + SLUG[params['artist.id']] + '-albums.json');
      else {
        const tags = fixture(FX + 'tags-' + kind + '.json').MediaContainer.Directory;
        const tag = tags.find(d => Number(d.key) + ID_SHIFT === Number(params[kind]));
        if (tag) body = fixture(FX + SLUG[params['artist.id']] + '-albums-' + kind + '-' + tag.title.toLowerCase() + '.json');
      }
    }
    const similar = u.pathname.match(/^\/library\/metadata\/(\d+)\/similar$/);
    if (similar && SLUG[similar[1]]) body = fixture(FX + SLUG[similar[1]] + '-similar.json');
    if (gates[u.pathname]) await gates[u.pathname];
    if (fail.includes(u.pathname)) return { ok: false, status: 500, text: async () => '' };
    if (!body) return { ok: false, status: 404, text: async () => '' };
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

async function open(artist = SP, { gates, timers, fail } = {}) {
  const calls = fakePlex(gates, fail);
  const opened = [];
  const server = new Server({ uri: 'http://pms:32400', token: 'tok', name: 'pms', id: 'm1' });
  session.server = server;
  session.userId = 7;
  initMusic({
    getServer: () => server,
    getUserId: () => 7,
    store: { get: (_k, fallback) => fallback, set() {} },
    createAudio: () => ({ open: url => opened.push(url), stop() {}, pause() {}, resume() {}, time: () => 0 }),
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

test('Enter on Play keeps the artist page on top once the queue plays', async () => {
  const { screen } = await open();
  startRouter();
  router.reset(screen);
  inject('enter');
  assert.equal(router.top(), screen); // the queue is not made yet
  await flush();
  assert.equal(router.top(), screen);
  assert.equal(music.state(), 'playing');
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

test('Radio shows Pause for a station that has a ratingKey too: one key rule for the button and the session', async () => {
  stationRatingKey = 'st-1';
  try {
    const { screen } = await open(SP);
    screen.onKey('right');
    screen.onKey('right');
    screen.onKey('enter');
    await flush();
    assert.deepEqual(heroButton(screen, 'artist-radio'), PAUSE);
  } finally {
    stationRatingKey = null;
  }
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

test('Down from Play reaches the first tab, Right the Albums tab, Down again reaches the content, Up walks back; the last Up is left to the chip', async () => {
  const { screen } = await open();
  onRouter(screen);
  inject('down');
  assert.equal(focused(screen), 'Popular');
  inject('right');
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
  onRouter(screen);
  inject('down');
  inject('right');
  assert.deepEqual(
    shownTiles(screen)
      .slice(0, 2)
      .map(t => t.find('tile-cap').textContent),
    [albums[0].title, albums[2].title], // Adore Demos II (a demo) is under Other
  );
  inject('down');
  inject('right');
  inject('enter');
  assert.equal(router.top().name, 'album');
  assert.equal(router.top().el.find('album-title').textContent, albums[2].title);
});

test('Down through 100 albums moves the grid by transform and creates no DOM node', async () => {
  const { screen } = await open(BS);
  onRouter(screen);
  inject('down');
  inject('right');
  inject('down');
  const track = screen.el.find('grid-track');
  const before = track.style.transform;
  const made = dom.created();
  for (let i = 0; i < 6; i++) inject('down'); // six rows of six
  assert.notEqual(track.style.transform, before);
  assert.match(track.style.transform, /^translateY\(-\d+px\)$/);
  assert.equal(dom.created(), made);
});

// The ring's top and bottom on the 1080 px screen, from the grid's own transforms (the grid sits 560 px down).
const ringOnScreen = screen => {
  const y = s => Number(/(-?\d+(?:\.\d+)?)px\)$/.exec(s)[1]);
  const top = 560 + 12 + y(screen.el.find('ring').style.transform) + y(screen.el.find('grid-track').style.transform);
  return { top, bottom: top + 256 };
};

test('The album grid keeps the focused row on the screen as focus moves down and back up', async () => {
  const { screen } = await open(BS);
  onRouter(screen);
  inject('down');
  inject('right');
  inject('down');
  for (let row = 0; row < 4; row++) {
    const { top, bottom } = ringOnScreen(screen);
    assert.ok(top >= 560 && bottom <= 1080, 'row ' + row + ' ring ' + top + '..' + bottom);
    inject('down');
  }
  for (let row = 3; row >= 0; row--) {
    inject('up');
    const { top, bottom } = ringOnScreen(screen);
    assert.ok(top >= 560 && bottom <= 1080, 'back up to row ' + row + ' ring ' + top + '..' + bottom);
  }
});

// The tiles the user can see: in a shown row, shown themselves, and filled.
const shownTiles = screen =>
  screen.el
    .all('grid-row')
    .filter(r => r.style.visibility !== 'hidden')
    .flatMap(r => r.all('tile'))
    .filter(t => t.style.visibility !== 'hidden' && t.find('tile-cap').textContent);
const tabLabels = screen => screen.el.all('artist-tab').map(t => t.getAttribute('aria-label'));
const currentTab = screen =>
  screen.el
    .all('artist-tab')
    .filter(t => t.classList.contains('on'))
    .map(t => t.getAttribute('aria-label'))
    .join();
const key = (screen, ...actions) => actions.forEach(a => screen.onKey(a));
// Reads the visible tab's grid from the tab row: Down into the content, Down to the last row, then Up back to the tab row.
function readTab(screen) {
  const seen = new Map();
  const collect = () => {
    for (const row of screen.el.all('grid-row')) {
      if (row.style.visibility === 'hidden') continue;
      for (const t of row.all('tile')) {
        if (t.style.visibility === 'hidden') continue;
        seen.set(row.style.transform + '|' + t.style.transform, t.find('tile-cap').textContent);
      }
    }
  };
  screen.onKey('down');
  collect();
  for (let i = 0; i < 40; i++) {
    screen.onKey('down');
    collect();
  }
  while (focused(screen) === '') screen.onKey('up');
  return [...seen.values()];
}
const wanted = screen =>
  shownTiles(screen)
    .map(t => t.find('tile-img')._want)
    .filter(Boolean)
    .map(u => Number(decodeURIComponent(u).match(/metadata\/(\d+)\/thumb/)[1]));
const keysOf = file => fixture(FX + file).MediaContainer.Metadata.map(a => Number(a.ratingKey));

test('Black Sabbath albums split into five tabs, then Similar, in order, no tab with the whole 100', async () => {
  const { screen } = await open(BS);
  assert.deepEqual(tabLabels(screen), ['Popular', 'Albums', 'Singles and EPs', 'Live', 'Compilations', 'Other', 'Similar', 'About']);
  assert.equal(currentTab(screen), 'Popular');
});

test('every Black Sabbath album sits in exactly one tab: 50, 15, 16, 17 and 2', async () => {
  const { screen } = await open(BS);
  key(screen, 'down', 'right');
  const sizes = [];
  for (let i = 0; i < 5; i++) {
    sizes.push(readTab(screen).length);
    screen.onKey('right');
  }
  assert.deepEqual(sizes, [50, 15, 16, 17, 2]);
});

test('failed format and subformat tag calls put every Black Sabbath album under Albums: one tab of 100', async () => {
  const { screen } = await open(BS, { fail: ['/library/sections/5/format', '/library/sections/5/subformat'] });
  assert.deepEqual(tabLabels(screen), ['Popular', 'Albums', 'Similar', 'About']);
  key(screen, 'down', 'right');
  assert.equal(readTab(screen).length, 100);
});

test('an album with no format is under Albums; a subformat Live album is only under Live', async () => {
  const { screen } = await open(BS);
  key(screen, 'down', 'right');
  const albums = readTab(screen);
  assert.equal(albums.includes('Essentials'), true); // no format and no subformat
  assert.equal(albums.includes('Live At Hammersmith Odeon [RHM2 07735]'), false);
  key(screen, 'right', 'right');
  assert.equal(currentTab(screen), 'Live');
  const live = readTab(screen);
  assert.equal(live.includes('Live At Hammersmith Odeon [RHM2 07735]'), true);
  assert.equal(live.includes('The End (EP) [none]'), true); // format EP and subformats Live and Compilation: Live wins
  assert.equal(readTab(screen).includes('Essentials'), false);
});

test('a Demo or Soundtrack album is only under Other; a Single with no subformat is under Singles and EPs', async () => {
  const { screen } = await open(BS);
  key(screen, 'down', 'right', 'right');
  const singles = readTab(screen);
  assert.equal(singles.includes('Black Moon (CDS) [IRSD-002]'), true);
  assert.equal(singles.includes('Time Machine (CDS) [PRO-CD-5311]'), false); // a Single that is also a Soundtrack
  key(screen, 'right', 'right', 'right');
  assert.equal(currentTab(screen), 'Other');
  assert.deepEqual(readTab(screen).sort(), [
    'Star Of India (Demo Archive Seventh Star Sessions - With Jeff Fenholt) (Demo)',
    'Time Machine (CDS) [PRO-CD-5311]',
  ]);
});

test('a tab with no albums is hidden and Left and Right skip it, with no wrap at either end', async () => {
  const { screen } = await open(CW);
  assert.deepEqual(tabLabels(screen), ['Popular', 'Albums', 'Singles and EPs', 'Live', 'Other', 'Similar', 'About']); // no Compilations
  key(screen, 'down');
  assert.equal(focused(screen), 'Popular');
  screen.onKey('left'); // first Left does nothing
  assert.equal(focused(screen), 'Popular');
  for (const expect of ['Albums', 'Singles and EPs', 'Live', 'Other', 'Similar', 'About', 'About']) {
    assert.equal(screen.onKey('right'), true);
    assert.equal(focused(screen), expect);
    assert.equal(currentTab(screen), expect);
  }
  screen.onKey('left');
  assert.equal(focused(screen), 'Similar');
});

test('the tab changes at once: the grid shows the new tab and OK on a tile opens its album page', async () => {
  const { screen } = await open(CW);
  onRouter(screen);
  inject('down');
  inject('right');
  inject('right');
  inject('right');
  assert.deepEqual(
    shownTiles(screen).map(t => t.find('tile-cap').textContent),
    ['Live at Roadburn 2012'],
  );
  inject('down');
  inject('enter');
  assert.equal(router.top().name, 'album');
  assert.equal(router.top().el.find('album-title').textContent, 'Live at Roadburn 2012');
});

test('an artist with one album and no format (AGONICA) shows only the Popular and Albums tabs', async () => {
  const { screen } = await open(AG);
  assert.deepEqual(tabLabels(screen), ['Popular', 'Albums']);
  screen.onKey('down');
  screen.onKey('right');
  assert.equal(focused(screen), 'Albums');
  screen.onKey('right');
  assert.equal(focused(screen), 'Albums');
});

test('only the visible tab requests its images', async () => {
  const { screen } = await open(BS);
  const live = keysOf('black-sabbath-albums-subformat-live.json');
  key(screen, 'down', 'right');
  const albums = wanted(screen);
  assert.equal(albums.length > 0, true);
  assert.equal(
    albums.some(k => live.includes(k)),
    false,
  );
  key(screen, 'right', 'right');
  const shown = wanted(screen);
  assert.equal(shown.length, 16);
  assert.equal(
    shown.every(k => live.includes(k)),
    true,
  );
});

test('the format and subformat ids come from the tag calls; the albums call runs once', async () => {
  const { calls } = await open(BS);
  const tagCalls = calls.filter(c => /\/(format|subformat)$/.test(c.path));
  assert.deepEqual(tagCalls.map(c => c.path).sort(), ['/library/sections/5/format', '/library/sections/5/subformat']);
  const typed = calls.filter(c => c.params.format || c.params.subformat);
  assert.deepEqual(
    typed.map(c => Number(c.params.format || c.params.subformat) - ID_SHIFT).sort(),
    [48479, 48480, 48596, 48641, 48656, 49100, 50523],
  );
  assert.equal(
    calls.filter(c => c.path === '/library/sections/5/all' && c.params.type === '9' && !c.params.format && !c.params.subformat).length,
    1,
  );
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

test('the Popular list is a part: a loader after 100 ms, a fade when its tracks land', async () => {
  let release;
  const gate = new Promise(resolve => {
    release = resolve;
  });
  const timers = fakeTimers();
  const { screen } = await open(SP, { gates: { '/library/sections/5/all': gate }, timers });
  const loader = screen.el.find('popular-loader');
  const list = screen.el.find('pop');
  timers.fire();
  assert.equal(loader.classList.contains('on'), true);
  assert.equal(list.classList.contains('on'), false);
  release();
  await flush();
  assert.equal(loader.classList.contains('on'), false);
  assert.equal(list.classList.contains('on'), true);
});

test('the Similar names are a part: a loader after 100 ms, a fade when the similar artists land', async () => {
  let release;
  const gate = new Promise(resolve => {
    release = resolve;
  });
  const timers = fakeTimers();
  const { screen } = await open(SP, { gates: { '/library/metadata/30087/similar': gate }, timers });
  const loader = screen.el.find('names-loader');
  const names = screen.el.find('artist-similar-names');
  timers.fire();
  assert.equal(loader.classList.contains('on'), true);
  assert.equal(names.classList.contains('on'), false);
  release();
  await flush();
  assert.equal(loader.classList.contains('on'), false);
  assert.equal(names.classList.contains('on'), true);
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

// Similar tab (ticket 05)
const libraryTitles = slug => fixture(FX + slug + '-similar.json').MediaContainer.Metadata.map(a => a.title);
const similarNames = screen => screen.el.find('artist-similar-names').textContent;

test('Smashing Pumpkins has a Similar tab after the album tabs; its tiles are the ten library similar artists', async () => {
  const { screen } = await open(SP);
  assert.deepEqual(tabLabels(screen).slice(-2), ['Similar', 'About']);
  key(screen, 'down');
  for (let i = 0; i < 8 && currentTab(screen) !== 'Similar'; i++) key(screen, 'right');
  assert.deepEqual(
    shownTiles(screen).map(t => t.find('tile-cap').textContent),
    libraryTitles('smashing-pumpkins'),
  );
});

test('OK on a Similar tile opens that artist page', async () => {
  const { screen } = await open(SP);
  onRouter(screen);
  inject('down');
  for (let i = 0; i < 8 && currentTab(screen) !== 'Similar'; i++) inject('right');
  inject('down');
  inject('right'); // Pearl Jam
  inject('enter');
  assert.equal(router.top().name, 'artist');
  assert.equal(router.top().el.find('artist-name').textContent, 'Pearl Jam');
});

test('names in Similar[] that the library has are not repeated: Smashing Pumpkins lists 20 names under its 10 tiles', async () => {
  const { screen } = await open(SP);
  const names = similarNames(screen);
  assert.equal(names, '');
  key(screen, 'down');
  for (let i = 0; i < 8 && currentTab(screen) !== 'Similar'; i++) key(screen, 'right');
  assert.equal(
    similarNames(screen),
    "Zwan, Billy Corgan, Bush, Local H, Jane's Addiction, Temple of the Dog, Pixies, Toadies, Screaming Trees, Veruca Salt, Dinosaur Jr., Everclear, Hum, Blind Melon, Garbage, Mother Love Bone, Mudhoney, Mad Season, Filter, Soul Asylum",
  );
  assert.equal(similarNames(screen).split(', ').length, 20);
  assert.equal(screen.el.find('artist-similar-names').classList.contains('hidden'), false);
});

test('a library name matches a Similar[] name by lower case: Black Sabbath lists Dio only as the tile DIO', async () => {
  const { screen } = await open(BS);
  key(screen, 'down');
  for (let i = 0; i < 8 && currentTab(screen) !== 'Similar'; i++) key(screen, 'right');
  const names = similarNames(screen).split(', ');
  assert.equal(names.includes('Dio'), false);
  assert.equal(names.includes('Ozzy Osbourne'), true);
  assert.equal(shownTiles(screen).length, 7);
});

test('Chelsea Wolfe has a Similar tab with 30 names, no tiles and no Radio; Down from the tab moves nothing', async () => {
  const { screen } = await open(CW);
  const radio = screen.el.all('artist-radio').filter(e => !e.classList.contains('hidden'));
  assert.equal(radio.length, 0);
  key(screen, 'down');
  for (let i = 0; i < 8 && currentTab(screen) !== 'Similar'; i++) key(screen, 'right');
  assert.equal(currentTab(screen), 'Similar');
  assert.equal(shownTiles(screen).length, 0);
  const all = fixture(FX + 'chelsea-wolfe-detail.json').MediaContainer.Metadata[0].Similar.map(s => s.tag);
  assert.equal(all.length, 30);
  assert.equal(similarNames(screen), all.join(', '));
  assert.equal(screen.onKey('down'), true);
  assert.equal(focused(screen), 'Similar');
  assert.equal(screen.el.classList.contains('in-content'), false);
  screen.onKey('up');
  assert.equal(focused(screen), 'Play');
});

test('a failed similar artists call still lists the Similar[] names: Chelsea Wolfe shows its 30', async () => {
  const shown = async fail => {
    const { screen } = await open(CW, { fail });
    key(screen, 'down');
    for (let i = 0; i < 8 && currentTab(screen) !== 'Similar'; i++) key(screen, 'right');
    assert.equal(currentTab(screen), 'Similar');
    return similarNames(screen);
  };
  const names = await shown([]);
  assert.match(names, /^\S/);
  assert.equal(await shown(['/library/metadata/26788/similar']), names);
});

test('AGONICA has no Similar tab and the names block stays hidden', async () => {
  const { screen } = await open(AG);
  assert.deepEqual(tabLabels(screen), ['Popular', 'Albums']);
  assert.equal(screen.el.find('artist-similar-names').classList.contains('hidden'), true);
});

test('the names under the tiles take no focus: Down on the tiles stops at the last row and Up walks back to the tab', async () => {
  const { screen } = await open(SP);
  key(screen, 'down');
  for (let i = 0; i < 8 && currentTab(screen) !== 'Similar'; i++) key(screen, 'right');
  key(screen, 'down', 'down', 'down', 'down'); // ten tiles: two rows
  assert.equal(screen.el.all('focus').length, 0);
  assert.equal(screen.el.classList.contains('in-content'), true);
  key(screen, 'up', 'up');
  assert.equal(focused(screen), 'Similar');
});

test('the Similar tiles request no image until the tab is shown, then at 240 by 240', async () => {
  const { screen } = await open(SP);
  assert.equal(screen.el.all('tile-img').filter(i => /\/(23958|28726)\//.test(decodeURIComponent(i._want || ''))).length, 0);
  key(screen, 'down');
  for (let i = 0; i < 8 && currentTab(screen) !== 'Similar'; i++) key(screen, 'right');
  const urls = shownTiles(screen).map(t => decodeURIComponent(t.find('tile-img')._want));
  assert.equal(urls.length, 10);
  assert.equal(
    urls.every(u => /width=240&height=240/.test(u)),
    true,
  );
});

test('Similar and About show before the album types are known; the album tabs then take their place before them', async () => {
  let release;
  const gate = new Promise(resolve => {
    release = resolve;
  });
  const { screen } = await open(SP, { gates: { '/library/sections/5/format': gate } });
  assert.deepEqual(tabLabels(screen), ['Similar', 'About']); // this fake has no popular tracks; the Popular tab then waits for the latest release card
  assert.equal(shownTiles(screen).length, 0); // no grid shows content until the albums settle
  release();
  await flush();
  assert.deepEqual(tabLabels(screen), ['Popular', 'Albums', 'Compilations', 'Other', 'Similar', 'About']);
  assert.equal(currentTab(screen), 'Popular');
  key(screen, 'down', 'right');
  assert.equal(currentTab(screen), 'Albums');
  assert.equal(shownTiles(screen).length > 0, true);
});

const heroButton = (screen, cls) => {
  const b = screen.el.find(cls);
  return [b.getAttribute('aria-label'), b.innerHTML];
};
const PLAY = ['Play', icons.playArrow];
const PAUSE = ['Pause', icons.pauseBars];

test('the artist Play shows Pause on the press while the artist plays from it, and toggles', async () => {
  const { screen } = await open();
  assert.deepEqual(heroButton(screen, 'artist-play'), PLAY);
  screen.onKey('enter');
  assert.equal(music.state(), 'loading');
  assert.deepEqual(heroButton(screen, 'artist-play'), PAUSE);
  await flush();
  assert.deepEqual(heroButton(screen, 'artist-play'), PAUSE);
  screen.onKey('enter');
  assert.equal(music.state(), 'paused');
  assert.deepEqual(heroButton(screen, 'artist-play'), PLAY);
  screen.onKey('enter');
  assert.equal(music.state(), 'playing');
  assert.deepEqual(heroButton(screen, 'artist-play'), PAUSE);
});

test('the artist Play stays Play while one of the artist albums plays from the album page, and a press starts the artist', async () => {
  const { screen, calls } = await open();
  await music.play({ kind: 'album', item: { ratingKey: '999', title: 'An album of the artist' } });
  assert.deepEqual(heroButton(screen, 'artist-play'), PLAY);
  screen.onKey('enter');
  assert.equal(calls.filter(c => c.method === 'POST').pop().params.uri, 'server://m1/com.plexapp.plugins.library/library/metadata/30087');
  await flush();
  assert.deepEqual(heroButton(screen, 'artist-play'), PAUSE);
});

test('Shuffle stays Shuffle and Radio shows Pause only while the artist station plays', async () => {
  const { screen } = await open(SP);
  await music.play({ kind: 'artist', item: SP });
  assert.deepEqual(heroButton(screen, 'artist-radio'), ['Radio', icons.radio]);
  screen.onKey('right');
  screen.onKey('right');
  screen.onKey('enter');
  await flush();
  assert.deepEqual(heroButton(screen, 'artist-radio'), PAUSE);
  assert.deepEqual(heroButton(screen, 'artist-play'), PLAY);
  screen.onKey('enter');
  assert.equal(music.state(), 'paused');
  assert.deepEqual(heroButton(screen, 'artist-radio'), ['Radio', icons.radio]);
});

const markedTiles = screen =>
  shownTiles(screen)
    .filter(t => t.find('tile-note').classList.contains('on'))
    .map(t => t.find('tile-cap').textContent);

test('the playing album shows the note mark in the Albums tab: a tile that binds later shows it, and Stop takes it away', async () => {
  const { screen } = await open(SP);
  await playAlbum(music, '30246'); // Adore, the first album
  onRouter(screen);
  inject('down');
  inject('right');
  assert.deepEqual(markedTiles(screen), ['Adore']);
  await playAlbum(music, '30163'); // Oceania
  assert.deepEqual(markedTiles(screen), ['Oceania']);
  music.pause();
  assert.deepEqual(markedTiles(screen), ['Oceania']);
  music.stop();
  assert.deepEqual(markedTiles(screen), []);
});
