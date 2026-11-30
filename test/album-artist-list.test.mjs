import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { after, beforeEach, test } from 'node:test';
import { FakeEl, installFakeDom } from './fake-dom.mjs';

installFakeDom();

const { Server } = await import('../app/js/plex/server.js');
const { initClient } = await import('../app/js/plex/client.js');
const { initMusic } = await import('../app/js/music/session.js');
const { AlbumScreen } = await import('../app/js/screens/album.js');
const { session } = await import('../app/js/session.js');
const router = await import('../app/js/router.js');

initClient({ store: { get: (_key, fallback) => fallback, set() {} }, device: { platform: 'Web', model: 'Browser', name: 'SamSUCKS' } });

const reset = () => {
  router.init(new FakeEl('div'));
  router.reset({ el: new FakeEl('div') });
};
beforeEach(reset);
after(reset);

const flush = () => new Promise(resolve => setImmediate(resolve));
const DIR = new URL('./fixtures/music/artist-album/', import.meta.url);
// A real track from the probe supplies the Media the list fixtures leave out.
const ITEM = JSON.parse(readFileSync(new URL('./fixtures/music/play-queue-album.json', import.meta.url), 'utf8')).MediaContainer
  .Metadata[0];
const fixture = name => JSON.parse(readFileSync(new URL(name, DIR), 'utf8')).MediaContainer;

// Plex behind fetch: the album's real tracks and detail from the ticket 01 probe. `mutate` edits each track.
// `lookups` maps a title searched in the Artists library to the fixture that answers it; any other title finds nothing.
// `tweak.item` edits the album item the screen opens from; `tweak.noDetail` makes the album detail fail. The album's artist detail always answers with the section.
// `tweak.detail` edits the album detail answer. `tweak.held` collects the Artists library lookups: each waits until its function runs.
// `tweak.strip` gives the album strip its albums.
async function open(id, mutate = t => t, lookups = {}, tweak = {}) {
  const detailFile = 'album-' + id + '-detail.json';
  const detail = existsSync(new URL(detailFile, DIR))
    ? fixture(detailFile).Metadata[0]
    : {
        ratingKey: id,
        type: 'album',
        title: 'Album ' + id,
        parentTitle: 'Artist',
        thumb: '/library/metadata/' + id + '/thumb/1',
        guid: 'local://' + id,
      };
  const tracks = fixture('album-' + id + '-tracks.json').Metadata.map(t => mutate({ Media: ITEM.Media, ...t }));
  const opened = [];
  const calls = [];
  globalThis.fetch = async (url, init = {}) => {
    const u = new URL(String(url));
    const reply = mc => ({ ok: true, text: async () => JSON.stringify({ MediaContainer: mc }) });
    calls.push(u.pathname + u.search);
    if (u.pathname === '/library/sections/5/all' && u.searchParams.get('type') === '8') {
      const file = lookups[u.searchParams.get('title')];
      const answer = reply(file ? fixture('artist-by-title-' + file + '.json') : { size: 0, totalSize: 0 });
      return tweak.held ? new Promise(resolve => tweak.held.push(() => resolve(answer))) : answer;
    }
    if (u.pathname === '/library/metadata/' + id + '/children') return reply({ size: tracks.length, Metadata: tracks });
    if (u.pathname === '/library/metadata/' + id) {
      if (tweak.noDetail) return { ok: false, status: 500, text: async () => '' };
      return reply({ Metadata: [tweak.detail ? tweak.detail(detail) : detail] });
    }
    if (u.pathname === '/library/metadata/' + detail.parentRatingKey) {
      return reply({ Metadata: [{ ratingKey: detail.parentRatingKey, librarySectionID: 5 }] });
    }
    const strip = '/library/metadata/' + detail.parentRatingKey + '/children';
    if (tweak.strip && u.pathname === strip) return reply({ Metadata: tweak.strip(detail) });
    if (u.pathname.endsWith('/children')) return reply({ size: 0, Metadata: [] }); // the album strip
    if (init.method === 'POST' && u.pathname === '/playQueues') {
      const items = tracks.map((t, i) => ({ ...t, playQueueItemID: 2000 + i }));
      const selected = items.find(t => t.key === u.searchParams.get('key')) || items[0];
      return reply({ playQueueID: 88, playQueueSelectedItemID: selected.playQueueItemID, Metadata: items });
    }
    return { ok: false, status: 404, text: async () => '' };
  };
  const server = new Server({ uri: 'http://pms:32400', token: 'tok', name: 'pms', id: 'm1' });
  session.server = server;
  session.userId = 7;
  initMusic({
    getServer: () => server,
    getUserId: () => 7,
    store: { get: (_k, fallback) => fallback, set() {} },
    createAudio: () => ({ open: url => opened.push(url), stop() {}, pause() {}, resume() {}, restart() {}, seek() {}, time: () => 0 }),
    doc: { hidden: false, addEventListener() {} },
  });
  const screen = AlbumScreen(tweak.item ? tweak.item(detail) : detail);
  router.push(screen);
  await flush();
  return { screen, opened, calls };
}

const rowOf = (screen, title) =>
  screen.el.all('track-row').find(r => r.style.visibility !== 'hidden' && r.find('track-title').textContent === title);
const goTo = (screen, title) => {
  for (let i = 0; i < 80 && !rowOf(screen, title); i++) screen.onKey('down');
  while (!rowOf(screen, title).classList.contains('focus')) screen.onKey('down');
  return rowOf(screen, title);
};
const listOf = screen => screen.el.find('artist-list');
const names = screen =>
  listOf(screen)
    .all('artist-list-row')
    .filter(r => r.style.visibility !== 'hidden');
const nameText = row => row.find('artist-list-name').textContent;
// Opens the Go to artist list of "Country Girl" on the DIO album, credited "Ronnie James Dio feat Black Sabbath".
async function openList(lookups = { 'Black Sabbath': 'black-sabbath' }, mutate = t => t) {
  const o = await open('27834', mutate, lookups);
  goTo(o.screen, 'Country Girl');
  o.screen.onKey('right');
  o.screen.onKey('enter');
  await flush();
  return o;
}

test('a Go to artist list still looking up names when the strip moves to another album never opens', async () => {
  const held = [];
  const later = d => ({ ratingKey: '99999', type: 'album', title: 'Later', parentRatingKey: d.parentRatingKey, parentTitle: 'DIO' });
  const { screen } = await open('27834', t => t, { 'Black Sabbath': 'black-sabbath' }, { held, strip: d => [d, later(d)] });
  goTo(screen, 'Country Girl');
  screen.onKey('right');
  screen.onKey('enter');
  await flush();
  while (screen.onKey('up')); // the tracks, the buttons, then the strip
  screen.onKey('right');
  assert.equal(screen.el.find('album-title').textContent, 'Later');
  while (held.length) {
    held.shift()();
    await flush();
  }
  assert.ok(!listOf(screen).classList.contains('open'));
});

test('Left from the right column returns to the track row, not to its Artists button', async () => {
  const { screen } = await open('27834', t => t, {}, { detail: d => ({ ...d, guid: 'plex://album/1', summary: 'A review.' }) });
  await flush();
  const row = goTo(screen, 'Country Girl');
  screen.onKey('right'); // Artists ›
  screen.onKey('right'); // the review box
  assert.ok(screen.el.find('about-bio').classList.contains('focus'));
  screen.onKey('left');
  assert.ok(row.classList.contains('focus'));
  assert.ok(!row.find('track-artists').classList.contains('focus'));
});

test('OK on "Artists ›" lists the album artist, then the credit names; names not in the library are dimmed and marked', async () => {
  const { screen } = await openList();
  assert.ok(listOf(screen).classList.contains('open'));
  assert.deepEqual(names(screen).map(nameText), ['DIO', 'Ronnie James Dio', 'Black Sabbath']);
  assert.deepEqual(
    names(screen).map(r => r.classList.contains('dim')),
    [false, true, false],
  );
  assert.equal(names(screen)[1].find('artist-list-note').textContent, 'not in your library');
  assert.equal(names(screen)[2].find('artist-list-note').textContent, '');
});

test('Go to artist finds the artists when the album item has no section and its detail fails: the album artist detail names the section', async () => {
  const bare = d => ({ ...d, librarySectionID: undefined });
  const o = await open('27834', t => t, { 'Black Sabbath': 'black-sabbath' }, { item: bare, noDetail: true });
  goTo(o.screen, 'Country Girl');
  o.screen.onKey('right');
  o.screen.onKey('enter');
  await flush();
  assert.equal(names(o.screen)[2].classList.contains('dim'), false);
});

const credited = text => t => (t.title === 'Country Girl' ? { ...t, originalTitle: text } : t);
const texts = screen => names(screen).map(nameText);
const dimmed = screen => names(screen).map(r => r.classList.contains('dim'));
const focusedName = screen =>
  names(screen)
    .filter(r => r.classList.contains('focus'))
    .map(nameText);
const lookedUp = calls => calls.filter(c => c.includes('type=8')).map(c => new URL('http://x' + c).searchParams.get('title'));

test('Down skips a name not in the library; OK on a library name opens its artist page', async () => {
  const { screen } = await openList();
  assert.deepEqual(focusedName(screen), ['DIO']);
  screen.onKey('down');
  assert.deepEqual(focusedName(screen), ['Black Sabbath']);
  screen.onKey('down');
  assert.deepEqual(focusedName(screen), ['Black Sabbath']);
  screen.onKey('up');
  screen.onKey('up');
  assert.deepEqual(focusedName(screen), ['DIO']);
  screen.onKey('down');
  assert.equal(screen.onKey('enter'), true);
  assert.equal(router.top().name, 'artist');
});

test('Back closes the list and leaves the album page', async () => {
  const { screen } = await openList();
  assert.equal(screen.onKey('back'), true);
  assert.ok(!listOf(screen).classList.contains('open'));
  assert.equal(router.top(), screen);
});

test('a credit that is one library artist shows as one name', async () => {
  const { screen, calls } = await openList({ 'DIO feat Deep Purple': 'dio-feat-deep-purple' }, credited('DIO feat Deep Purple'));
  assert.deepEqual(texts(screen), ['DIO', 'DIO feat Deep Purple']);
  assert.deepEqual(dimmed(screen), [false, false]);
  assert.deepEqual(lookedUp(calls), ['DIO feat Deep Purple']);
});

test('a credit splits on every separator, case-insensitive', async () => {
  const split = async (credit, expected) => {
    const { screen, calls } = await openList({}, credited(credit));
    assert.deepEqual(texts(screen), ['DIO', ...expected]);
    assert.deepEqual(lookedUp(calls), [credit, ...expected]);
  };
  await split('Ann Feat Bob feat. Cy FT. Di Featuring Ed', ['Ann', 'Bob', 'Cy', 'Di', 'Ed']);
  await split('Fay WITH Gus vs Hal & Ike', ['Fay', 'Gus', 'Hal', 'Ike']);
  await split('Jo, Kim / Lu; Mo', ['Jo', 'Kim', 'Lu', 'Mo']);
});

test('a name that is in the library once is not listed twice, whatever its case or leading "The"', async () => {
  const { screen } = await openList({ 'Black Sabbath': 'black-sabbath' }, credited('the dio & Black Sabbath feat BLACK  sabbath'));
  assert.deepEqual(texts(screen), ['DIO', 'Black Sabbath']);
});

test('a substring match is not a match: "Sabbath" is not in the library when only longer names contain it', async () => {
  const { screen } = await openList({ Sabbath: 'sabbath' }, credited('Sabbath'));
  assert.deepEqual(texts(screen), ['DIO', 'Sabbath']);
  assert.deepEqual(dimmed(screen), [false, true]);
});

test('the lookup drops a leading "The": "The Smashing Pumpkins" is found as "Smashing Pumpkins"', async () => {
  const { screen, calls } = await openList({ 'Smashing Pumpkins': 'smashing-pumpkins' }, credited('The Smashing Pumpkins'));
  assert.deepEqual(lookedUp(calls), ['Smashing Pumpkins']);
  assert.deepEqual(dimmed(screen), [false, false]);
});
