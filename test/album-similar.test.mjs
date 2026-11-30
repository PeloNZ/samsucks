import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { after, beforeEach, test } from 'node:test';
import { FakeEl, installFakeDom } from './fake-dom.mjs';
import { playAlbum as play } from './play-album.mjs';

installFakeDom();

const { Server } = await import('../app/js/plex/server.js');
const { initClient } = await import('../app/js/plex/client.js');
const { initMusic, music } = await import('../app/js/music/session.js');
const { AlbumScreen } = await import('../app/js/screens/album.js');
const { session } = await import('../app/js/session.js');
const router = await import('../app/js/router.js');
const { createSimilar } = await import('../app/js/ui/similar-albums.js');

initClient({ store: { get: (_key, fallback) => fallback, set() {} }, device: { platform: 'Web', model: 'Browser', name: 'SamSUCKS' } });

const reset = () => {
  router.init(new FakeEl('div'));
  router.reset({ el: new FakeEl('div') });
};
beforeEach(reset);
after(reset);

// Timers the test moves by hand.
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
    fire: () => {
      for (const t of [...pending.values()]) t.fn();
    },
  };
}

const flush = () => new Promise(resolve => setImmediate(resolve));
const DIR = new URL('./fixtures/music/artist-album/', import.meta.url);
const fixture = name => JSON.parse(readFileSync(new URL(name, DIR), 'utf8'));
const detailOf = id => fixture('album-' + id + '-detail.json').MediaContainer.Metadata[0];

// Plex behind fetch, answering with the ticket 01 probe responses.
// `styleCalls` lists the style ids asked, in order. `hold` keeps the answers of the style ids it names until `release` runs.
// `detail` replaces fields of an album's detail; an album with no fixture gets a matched detail with no styles.
// `extra` adds albums to the front of a style's answer.
function fakePlex({ hold = [], detail = {}, extra = {} } = {}) {
  const styleCalls = [];
  const held = {};
  const reply = mc => ({ ok: true, text: async () => JSON.stringify({ MediaContainer: mc }) });
  const strip = fixture('chelsea-wolfe-albums.json').MediaContainer;
  globalThis.fetch = async url => {
    const u = new URL(String(url));
    if (u.pathname === '/library/sections/5/all' && u.searchParams.get('type') === '9' && u.searchParams.get('style')) {
      const id = u.searchParams.get('style');
      styleCalls.push(id);
      const mc = fixture('albums-style-' + id + '.json').MediaContainer;
      const answer = reply({ ...mc, Metadata: [...(extra[id] || []), ...mc.Metadata] });
      if (!hold.includes(id)) return answer;
      return new Promise(resolve => {
        held[id] = () => resolve(answer);
      });
    }
    if (u.pathname === '/library/metadata/26788/children') return reply(strip);
    const m = u.pathname.match(/^\/library\/metadata\/(\d+)(\/children)?$/);
    if (!m) return { ok: false, status: 404, text: async () => '' };
    if (m[2]) {
      const file = 'album-' + m[1] + '-tracks.json';
      return reply(existsSync(new URL(file, DIR)) ? fixture(file).MediaContainer : { size: 0, Metadata: [] });
    }
    const file = 'album-' + m[1] + '-detail.json';
    const base = existsSync(new URL(file, DIR))
      ? detailOf(m[1])
      : { ...strip.Metadata.find(a => a.ratingKey === m[1]), guid: 'plex://album/x', librarySectionID: 5, Style: [] };
    return reply({ size: 1, Metadata: [{ ...base, ...detail[m[1]] }] });
  };
  return { styleCalls, release: id => held[id]() };
}

async function open(id, options) {
  const plex = fakePlex(options);
  const server = new Server({ uri: 'http://pms:32400', token: 'tok', name: 'pms', id: 'm1' });
  session.server = server;
  session.userId = 7;
  initMusic({
    getServer: () => server,
    getUserId: () => 7,
    store: { get: (_k, fallback) => fallback, set() {} },
    createAudio: () => ({ open() {}, stop() {}, pause() {}, resume() {}, restart() {}, seek() {}, time: () => 0 }),
    doc: { hidden: false, addEventListener() {} },
  });
  const screen = AlbumScreen(detailOf(id), { timers: options && options.timers });
  router.push(screen);
  await flush();
  return { screen, ...plex };
}

// The Similar albums grid: the filled tiles of the rows that show, as "title · artist".
const gridTiles = screen => {
  const block = screen.el.find('similar-albums');
  if (!block) return [];
  return block
    .all('grid-row')
    .filter(r => r.style.visibility !== 'hidden')
    .flatMap(r => r.all('tile'))
    .filter(t => t.style.visibility !== 'hidden');
};
const labels = screen =>
  gridTiles(screen).map(t => t.find('tile-cap').textContent + ' · ' + t.find('tile-sub').textContent.split(' · ')[0]);

// Abyss (26869, Chelsea Wolfe) has four styles. Counting the albums of other artists across the four style answers by hand: the first six
// by styles shared (2 each), ties in the order the answers list them.
const ABYSS = [
  'The 1975 (Deluxe Edition) · The 1975',
  'The Optimist · Anathema',
  'The Optimist · Anathema',
  'AM · Arctic Monkeys',
  'Relationship of Command · At the Drive-In',
  'The Big Come Up · The Black Keys',
];

test('an album shows similar albums by other artists, most shared styles first', async () => {
  const { screen } = await open('26869');
  assert.deepEqual(labels(screen), ABYSS);
  assert.equal(screen.el.find('album-side').find('similar-albums'), null);
});

test('Similar albums is a 4-column grid below the album, left of the right column, on tiles the size of the Albums library grid', async () => {
  const { screen } = await open('26869');
  const page = screen.el.find('album-page');
  assert.equal(page.find('similar-albums').parentNode, page);
  const tile = gridTiles(screen)[0];
  assert.equal(tile.find('tile-frame').style.width, '240px');
  assert.equal(tile.find('tile-frame').style.height, '240px');
  // Six albums in rows of four, 304 px apart (240 px and the 64 px gap of the Albums library grid): four, then two.
  const rows = screen.el
    .find('similar-albums')
    .all('grid-row')
    .filter(r => r.style.visibility !== 'hidden')
    .map(r =>
      r
        .all('tile')
        .filter(t => t.style.visibility !== 'hidden')
        .map(t => t.style.transform),
    );
  const at = c => 'translateX(' + c * 304 + 'px)';
  assert.deepEqual(rows, [[0, 1, 2, 3].map(at), [0, 1].map(at)]);
});

test('the Similar albums grid ends left of the right column, which starts at 1424 px', () => {
  const css = readFileSync(new URL('../app/css/app.css', import.meta.url), 'utf8');
  const rule = sel => [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].find(m => m[1].trim() === sel);
  const px = (sel, prop) => Number(new RegExp(prop + ':\\s*(\\d+)px').exec(rule(sel)[2])[1]);
  const right = px('.grid', 'left') + px('.similar-albums .grid', 'width');
  assert.ok(right <= px('.album-side', 'left') - 48, 'grid ends at ' + right);
});

test('an album detail with no guid still shows About and Similar albums', async () => {
  const { screen } = await open('26869', { detail: { 26869: { guid: null } } });
  assert.equal(screen.el.find('about-bio') !== null, true);
  assert.equal(gridTiles(screen).length, 6);
});

test('Similar albums is a part: a loader after 100 ms, a fade when the style answers land', async () => {
  const timers = fakeTimers();
  const { screen, release } = await open('26869', { hold: ['48476'], timers });
  timers.fire();
  assert.equal(screen.el.find('similar-loader').classList.contains('on'), true);
  assert.equal(screen.el.find('similar-albums'), null);
  release('48476');
  await flush();
  assert.equal(screen.el.find('similar-loader').classList.contains('on'), false);
  assert.equal(screen.el.find('similar-albums').classList.contains('on'), true);
});

test('albums by the same artist are not similar', async () => {
  const { screen } = await open('26869');
  assert.equal(
    labels(screen).some(l => l.endsWith('· Chelsea Wolfe')),
    false,
  );
});

test('an album with no styles shows no Similar albums and asks for no style', async () => {
  const { screen, styleCalls } = await open('30246');
  assert.equal(screen.el.find('similar-albums'), null);
  assert.equal(screen.el.find('album-side').children.length, 0);
  assert.deepEqual(styleCalls, []);
});

// Three albums by one artist that every style answer lists: they share the most styles, yet only two may show.
const zeds = ['z1', 'z2', 'z3'].map(k => ({
  ratingKey: k,
  type: 'album',
  title: 'Zed ' + k,
  parentTitle: 'Zed',
  parentRatingKey: 'zed',
  thumb: '/library/metadata/' + k + '/thumb/1',
}));

test('no artist has more than two albums, and the next album by another artist takes the place', async () => {
  const extra = { 48476: zeds, 49094: zeds, 48684: zeds, 48475: zeds };
  const { screen } = await open('26869', { extra });
  assert.deepEqual(labels(screen), ['Zed z1 · Zed', 'Zed z2 · Zed', ...ABYSS.slice(0, 4)]);
});

test('a similar tile asks for its cover at the exact tile size', async () => {
  const { screen } = await open('26869');
  const src = new URL(gridTiles(screen)[0].find('tile-img')._want);
  assert.equal(src.searchParams.get('width'), '240');
  assert.equal(src.searchParams.get('height'), '240');
  assert.equal(src.searchParams.get('url'), '/library/metadata/32808/thumb/1772680280');
});

// The strip runs oldest first: ... I Love You All The Time, Abyss (Deluxe Edition) (26869), Hiss Spun, ..., Birth of Violence (26856) ...
const toStrip = screen => {
  screen.onKey('up'); // list to buttons
  screen.onKey('up'); // buttons to strip
};
async function stripTo(screen, title, key) {
  for (let i = 0; i < 12 && screen.el.find('album-title').textContent !== title; i++) {
    screen.onKey(key);
    await flush();
  }
  assert.equal(screen.el.find('album-title').textContent, title);
}
const BIRTH = 'Birth of Violence';
const ABYSS_TITLE = 'Abyss (Deluxe Edition)';
// Style 48475 alone: the albums of other artists it lists, two per artist, in the answer's order.
const STYLE_48475 = [
  'Aladdin Sane · David Bowie',
  'Legacy [Deluxe Edition] · David Bowie',
  'Amputechture · The Mars Volta',
  'In Absentia · Porcupine Tree',
  'Amnesiac (1) · Radiohead',
  'Hail to the Thief · Radiohead',
];

test('a strip move shows the similar albums of the new album', async () => {
  const { screen } = await open('26869', { detail: { 26856: { Style: [{ id: 48475, tag: 'Experimental Rock' }] } } });
  toStrip(screen);
  await stripTo(screen, BIRTH, 'right');
  assert.deepEqual(labels(screen), STYLE_48475);
});

test('a strip move refills the similar tiles: the same tile elements show the new albums', async () => {
  const { screen } = await open('26869', { detail: { 26856: { Style: [{ id: 48475, tag: 'Experimental Rock' }] } } });
  const before = screen.el.find('similar-albums').all('tile');
  toStrip(screen);
  await stripTo(screen, BIRTH, 'right');
  const after = screen.el.find('similar-albums').all('tile');
  assert.equal(after.length, before.length);
  assert.equal(
    after.every((t, i) => t === before[i]),
    true,
  );
});

test('a strip move to an album with no styles removes Similar albums', async () => {
  const { screen } = await open('26869', { detail: { 26856: { Style: [] } } });
  toStrip(screen);
  await stripTo(screen, BIRTH, 'right');
  assert.equal(screen.el.find('similar-albums'), null);
});

test('a style asked for twice, by two albums or by a move back, is fetched once', async () => {
  const detail = {
    26856: {
      Style: [
        { id: 48475, tag: 'Experimental Rock' },
        { id: 48476, tag: 'Alternative/Indie Rock' },
      ],
    },
  };
  const { screen, styleCalls } = await open('26869', { detail });
  toStrip(screen);
  await stripTo(screen, BIRTH, 'right');
  await stripTo(screen, ABYSS_TITLE, 'left');
  assert.deepEqual([...styleCalls].sort(), ['48475', '48476', '48684', '49094']);
  assert.deepEqual(labels(screen), ABYSS);
});

test("a late style answer for the old album never shows on the new album's page", async () => {
  const detail = { 26856: { Style: [{ id: 48475, tag: 'Experimental Rock' }] } };
  const { screen, release } = await open('26869', { hold: ['48476'], detail });
  toStrip(screen);
  await stripTo(screen, BIRTH, 'right');
  release('48476');
  await flush();
  assert.deepEqual(labels(screen), STYLE_48475);
  assert.equal(screen.el.all('similar-albums').length, 1);
});

// Focus and scroll. The page scrolls by transform: the grid sits one screen below the top, so entering it moves the page up 1080 px.
const focused = screen =>
  screen.el
    .all('focus')
    .map(e => (e.find('track-title') ? 'track ' + e.find('track-title').textContent : e.getAttribute('aria-label') || e.textContent))
    .join('|');
const scrollOf = screen => screen.el.find('album-page').style.transform;
const SCROLLED = 'translateY(-1080px)';
const TOP = 'translateY(0px)';
const inGrid = screen => screen.el.classList.contains('in-similar');
// The column of the grid ring: tiles are 304 px apart and the ring sits 8 px left of its tile.
const ringCol = screen => {
  const m = /translate\((-?\d+)px/.exec(screen.el.find('similar-albums').find('ring').style.transform);
  return (Number(m[1]) + 8) / 304;
};
const LAST_TRACK = fixture('album-26869-tracks.json').MediaContainer.Metadata.at(-1).title;
const toLastTrack = screen => {
  for (let i = 0; i < 60 && focused(screen) !== 'track ' + LAST_TRACK; i++) screen.onKey('down');
  assert.equal(focused(screen), 'track ' + LAST_TRACK);
};
const toLastChips = screen => {
  screen.onKey('right'); // review box
  screen.onKey('down'); // style chips
  screen.onKey('down'); // mood chips
  assert.equal(focused(screen), 'Bleak');
};

test('Down from the last track enters the grid on its first tile and scrolls the page up', async () => {
  const { screen } = await open('26869');
  toLastTrack(screen);
  assert.equal(inGrid(screen), false);
  assert.equal(scrollOf(screen), TOP);
  assert.equal(screen.onKey('down'), true);
  assert.equal(inGrid(screen), true);
  assert.equal(ringCol(screen), 0);
  assert.equal(scrollOf(screen), SCROLLED);
});

test('Down from the bottom of the right column enters the grid and scrolls the page up', async () => {
  const { screen } = await open('26869');
  toLastChips(screen);
  assert.equal(scrollOf(screen), TOP);
  assert.equal(screen.onKey('down'), true);
  assert.equal(inGrid(screen), true);
  assert.equal(scrollOf(screen), SCROLLED);
});

test('Up from the grid returns to the last track it came from and scrolls back', async () => {
  const { screen } = await open('26869');
  toLastTrack(screen);
  screen.onKey('down');
  assert.equal(screen.onKey('up'), true);
  assert.equal(inGrid(screen), false);
  assert.equal(focused(screen), 'track ' + LAST_TRACK);
  assert.equal(scrollOf(screen), TOP);
});

test('Up from the grid returns to the chip row of the right column it came from', async () => {
  const { screen } = await open('26869');
  toLastChips(screen);
  screen.onKey('down');
  assert.equal(screen.onKey('up'), true);
  assert.equal(inGrid(screen), false);
  assert.equal(focused(screen), 'Bleak');
  assert.equal(scrollOf(screen), TOP);
});

test('Back from the grid puts focus on Play and scrolls back to the top', async () => {
  const { screen } = await open('26869');
  toLastTrack(screen);
  screen.onKey('down');
  assert.equal(screen.onKey('back'), true);
  assert.equal(inGrid(screen), false);
  assert.equal(focused(screen), 'Play');
  assert.equal(scrollOf(screen), TOP);
});

// The ring's row: rows are 338 px apart (240 px tile, 70 px caption, 28 px gap) and the ring sits 8 px above its tile.
const ringRow = screen => {
  const m = /translate\(-?\d+px,\s*(-?\d+)px/.exec(screen.el.find('similar-albums').find('ring').style.transform);
  return (Number(m[1]) + 8) / 338;
};

test('Left and Right move along a grid row and stop at its ends; Down and Up move between the two rows', async () => {
  const { screen } = await open('26869');
  toLastTrack(screen);
  screen.onKey('down');
  assert.equal(screen.onKey('left'), true);
  assert.equal(ringCol(screen), 0);
  for (let i = 0; i < 7; i++) assert.equal(screen.onKey('right'), true);
  assert.equal(ringCol(screen), 3);
  screen.onKey('left');
  assert.equal(ringCol(screen), 2);
  assert.equal(screen.onKey('down'), true);
  assert.equal(ringRow(screen), 1);
  assert.equal(inGrid(screen), true);
  assert.equal(screen.onKey('up'), true);
  assert.equal(ringRow(screen), 0);
  assert.equal(inGrid(screen), true);
});

test('OK on a grid tile opens that album page', async () => {
  const { screen } = await open('26869');
  toLastTrack(screen);
  screen.onKey('down');
  screen.onKey('right');
  screen.onKey('enter');
  await flush();
  assert.equal(router.top().name, 'album');
  assert.equal(router.top().el.find('album-title').textContent, 'The Optimist');
});

test('with no Similar albums, Down from the last track stays on the track and the page stays put', async () => {
  const { screen } = await open('30246');
  const last = fixture('album-30246-tracks.json').MediaContainer.Metadata.at(-1).title;
  for (let i = 0; i < 60; i++) screen.onKey('down');
  assert.equal(focused(screen), 'track ' + last);
  assert.equal(inGrid(screen), false);
  assert.equal(scrollOf(screen), TOP);
});

const playAlbum = key => play(music, key);

// The titles of the tiles that show the note mark in a block of the page.
const similarMarks = screen =>
  screen.el
    .find('similar-albums')
    .all('tile-note')
    .filter(n => n.classList.contains('on'))
    .map(n => n.parentNode.parentNode.find('tile-cap').textContent);
const stripMarks = screen =>
  screen.el
    .find('album-strip')
    .all('strip-note')
    .filter(n => n.classList.contains('on'))
    .map(n => n.parentNode.getAttribute('aria-label'));

test('the playing album shows the note mark in Similar albums; the mark follows the track and goes after stop', async () => {
  const { screen } = await open('26869');
  assert.deepEqual(similarMarks(screen), []);
  await playAlbum('32808'); // The 1975 (Deluxe Edition), the first similar album
  assert.deepEqual(similarMarks(screen), ['The 1975 (Deluxe Edition)']);
  music.pause();
  assert.deepEqual(similarMarks(screen), ['The 1975 (Deluxe Edition)']);
  music.resume();
  await playAlbum('26869'); // the album shown, by another artist's list: no similar tile holds it
  assert.deepEqual(similarMarks(screen), []);
  await playAlbum('32808');
  music.stop();
  assert.deepEqual(similarMarks(screen), []);
});

test('the playing album shows the note mark on its cover in the album strip, and only there', async () => {
  const { screen } = await open('26869');
  assert.deepEqual(stripMarks(screen), []);
  await playAlbum('26869');
  assert.deepEqual(stripMarks(screen), ['Abyss (Deluxe Edition)']);
  await playAlbum('26843'); // Hiss Spun, next to the album shown
  assert.deepEqual(stripMarks(screen), ['Hiss Spun']);
  music.stop();
  assert.deepEqual(stripMarks(screen), []);
});

test('a hidden album page keeps its marks right: a change while another screen covers it shows on return', async () => {
  const { screen } = await open('26869');
  router.push({ el: new FakeEl('div') });
  await playAlbum('32808');
  assert.deepEqual(similarMarks(screen), ['The 1975 (Deluxe Edition)']);
});

test('a destroyed album page stops listening to the music session', async () => {
  const { screen } = await open('26869');
  router.back();
  await playAlbum('32808');
  assert.deepEqual(similarMarks(screen), []);
});
