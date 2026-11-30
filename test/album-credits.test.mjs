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
async function open(id, mutate = t => t) {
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
  globalThis.fetch = async (url, init = {}) => {
    const u = new URL(String(url));
    const reply = mc => ({ ok: true, text: async () => JSON.stringify({ MediaContainer: mc }) });
    if (u.pathname === '/library/metadata/' + id + '/children') return reply({ size: tracks.length, Metadata: tracks });
    if (u.pathname === '/library/metadata/' + id) return reply({ Metadata: [detail] });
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
  const screen = AlbumScreen(detail);
  router.push(screen);
  await flush();
  return { screen, opened };
}

const rowOf = (screen, title) =>
  screen.el.all('track-row').find(r => r.style.visibility !== 'hidden' && r.find('track-title').textContent === title);
// Moves focus down until the row of `title` is on screen.
const goTo = (screen, title) => {
  for (let i = 0; i < 80 && !rowOf(screen, title); i++) screen.onKey('down');
  while (!rowOf(screen, title).classList.contains('focus')) screen.onKey('down');
  return rowOf(screen, title);
};
const credit = (screen, title) => rowOf(screen, title).find('track-artist').textContent;
const focused = screen =>
  screen.el
    .all('focus')
    .map(e => (e.find('track-title') ? 'track ' + e.find('track-title').textContent : e.textContent))
    .join('|');

test('"The Smashing Pumpkins" on a Smashing Pumpkins album shows no credit, whatever its case or spacing', async () => {
  const { screen } = await open('30099');
  assert.equal(credit(screen, 'Tales of a Scorched Earth'), '');
  const odd = await open('30099', t => ({ ...t, originalTitle: t.originalTitle && '  THE   smashing pumpkins ' }));
  assert.equal(credit(odd.screen, 'Tales of a Scorched Earth'), '');
});

test('a credit that only ends like the album artist name is still a credit', async () => {
  const other = t => ({ ...t, grandparentTitle: 'ory of a Deadman', originalTitle: 'Theory of a Deadman' });
  const { screen } = await open('30099', other);
  assert.equal(credit(screen, 'Tales of a Scorched Earth'), 'Theory of a Deadman');
});

test('DIO "Country Girl" and a "Puscifier Feat." track show the credit the server gives', async () => {
  assert.equal(credit((await open('27834')).screen, 'Country Girl'), 'Ronnie James Dio feat Black Sabbath');
  assert.equal(credit((await open('23316')).screen, 'Rev 22-20'), 'Puscifier Feat. Maynard James, Keenan & Danny Lohner');
});

test('"Free To Die (Feat. Filter)" shows its title as given and no guessed credit', async () => {
  const { screen } = await open('21673');
  goTo(screen, 'Free To Die (Feat. Filter)');
  assert.equal(credit(screen, 'Free To Die (Feat. Filter)'), '');
  assert.equal(rowOf(screen, 'Free To Die (Feat. Filter)').find('track-artists').textContent, '');
});

test('a row with a credit has an "Artists ›" button and a row with none has no label', async () => {
  const { screen } = await open('27834');
  assert.equal(rowOf(screen, 'Country Girl').find('track-artists').textContent, 'Artists ›');
  assert.equal(rowOf(screen, 'The Mob Rules').find('track-artists').textContent, '');
});

test('Right from a row with a credit reaches the button; OK on the row still plays the track', async () => {
  const { screen, opened } = await open('27834');
  goTo(screen, 'Country Girl');
  assert.equal(screen.onKey('right'), true);
  assert.ok(rowOf(screen, 'Country Girl').find('track-artists').classList.contains('focus'));
  screen.onKey('left');
  assert.ok(!rowOf(screen, 'Country Girl').find('track-artists').classList.contains('focus'));
  screen.onKey('enter');
  await flush();
  assert.equal(opened.length, 1);
  assert.match(opened[0], /\/library\/parts\//);
});

test('Right from a row with no credit, and from the button, reaches the first item of the right column', async () => {
  const guest = t => (t.index === 2 ? { ...t, originalTitle: 'Guest' } : t);
  const { screen } = await open('25667', guest);
  const first = focused(screen);
  assert.match(first, /^track /);
  screen.onKey('right');
  const side = focused(screen);
  assert.ok(!side.startsWith('track'));
  screen.onKey('left');
  screen.onKey('down');
  assert.equal(rowOf(screen, focused(screen).slice(6)).find('track-artist').textContent, 'Guest');
  screen.onKey('right');
  assert.ok(focused(screen).includes('Artists ›'));
  screen.onKey('right');
  assert.equal(focused(screen), side);
});
