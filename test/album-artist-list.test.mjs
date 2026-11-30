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
async function open(id, mutate = t => t, lookups = {}) {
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
      return reply(file ? fixture('artist-by-title-' + file + '.json') : { size: 0, totalSize: 0 });
    }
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
const names = screen => listOf(screen).all('artist-list-row').filter(r => r.style.visibility !== 'hidden');
const nameText = row => row.find('artist-list-name').textContent;
// Opens the Go to artist list of "Country Girl" on the DIO album, credited "Ronnie James Dio feat Black Sabbath".
async function openList(lookups = { 'Black Sabbath': 'black-sabbath' }, mutate) {
  const o = await open('27834', mutate, lookups);
  goTo(o.screen, 'Country Girl');
  o.screen.onKey('right');
  o.screen.onKey('enter');
  await flush();
  return o;
}

test('OK on "Artists ›" lists the album artist first, then each credit name; names not in the library are dimmed and marked', async () => {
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
