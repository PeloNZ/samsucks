import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, afterEach, test } from 'node:test';
import { FakeEl, installFakeDom } from './fake-dom.mjs';

installFakeDom();

const { Server } = await import('../app/js/plex/server.js');
const { initClient } = await import('../app/js/plex/client.js');
const { initMusic } = await import('../app/js/music/session.js');
const { ArtistScreen } = await import('../app/js/screens/artist.js');
const { session } = await import('../app/js/session.js');
const router = await import('../app/js/router.js');
const { initInput, inject } = await import('../app/js/input.js');

initClient({ store: { get: (_key, fallback) => fallback, set() {} }, device: { platform: 'Web', model: 'Browser', name: 'SamSUCKS' } });

const flush = () => new Promise(resolve => setImmediate(resolve));
const fixture = name => JSON.parse(readFileSync(new URL('./fixtures/music/artist-album/' + name, import.meta.url), 'utf8'));

const SP = { ratingKey: '30087', type: 'artist', title: 'Smashing Pumpkins', thumb: '/library/metadata/30087/thumb/1795836640' };

// Local storage that keeps what the app writes, so a test can see whether a saved view changed.
const stored = new Map();
globalThis.localStorage = {
  getItem: k => (stored.has(k) ? stored.get(k) : null),
  setItem: (k, v) => stored.set(k, String(v)),
  removeItem: k => stored.delete(k),
  key: i => [...stored.keys()][i] || null,
  get length() {
    return stored.size;
  },
};

/** The /all requests the library made: their query parameters. */
let allCalls = [];

// Plex behind fetch: the artist detail, and the section's /all list (two artists) for any filter.
function fakePlex() {
  allCalls = [];
  globalThis.fetch = async url => {
    const u = new URL(String(url));
    if (u.pathname === '/library/metadata/30087')
      return { ok: true, text: async () => JSON.stringify(fixture('smashing-pumpkins-detail.json')) };
    if (u.pathname === '/library/sections/5/all') {
      allCalls.push(Object.fromEntries(u.searchParams));
      const Metadata = [
        { ratingKey: '1', type: 'artist', title: 'Artist One', thumb: '/library/metadata/1/thumb/1' },
        { ratingKey: '2', type: 'artist', title: 'Artist Two', thumb: '/library/metadata/2/thumb/1' },
      ];
      return { ok: true, text: async () => JSON.stringify({ MediaContainer: { size: 2, totalSize: 2, Metadata } }) };
    }
    return { ok: false, status: 404, text: async () => '' };
  };
}

const reset = () => {
  router.init({ appendChild() {}, removeChild() {} }, null);
  initInput({ document: globalThis.document, raf: cb => cb() });
  router.reset({ el: new FakeEl('div') });
};
afterEach(reset);
after(reset);

async function open() {
  fakePlex();
  const server = new Server({ uri: 'http://pms:32400', token: 'tok', name: 'pms', id: 'm1' });
  session.server = server;
  session.userId = 7;
  initMusic({
    getServer: () => server,
    getUserId: () => 7,
    store: { get: (_k, fallback) => fallback, set() {} },
    createAudio: () => ({ open() {}, stop() {}, time: () => 0 }),
    doc: { hidden: false, addEventListener() {} },
  });
  const screen = ArtistScreen(SP, { measure: () => ({ content: 100, view: 100 }) });
  await flush();
  reset();
  const base = { el: new FakeEl('div') };
  router.reset(base);
  router.push(screen);
  return { screen, base };
}

const focused = screen =>
  screen.el
    .all('focus')
    .map(e => e.getAttribute('aria-label'))
    .join();

// Moves focus to the About tab, its content, then the first style chip.
function toFirstChip(screen) {
  inject('down');
  for (let i = 0; i < 10 && focused(screen) !== 'About'; i++) inject('right');
  inject('down');
  inject('down');
}

test('OK on a style chip opens the Artists library with that one style filter', async () => {
  const { screen } = await open();
  toFirstChip(screen);
  inject('enter');
  await flush();
  const top = router.top();
  assert.equal(top.name, 'music');
  assert.deepEqual(allCalls.map(c => [c.type, c.style]), [['8', '48476']]); // Alternative/Indie Rock, from the detail fixture
  assert.equal(top.el.find('lib-active').textContent, 'Alternative/Indie Rock');
  assert.equal(top.el.find('lib-count').textContent, '2 artists');
});
