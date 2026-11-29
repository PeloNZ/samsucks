import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as icons from '../app/js/ui/icons.js';

test("the station symbols keep Material's viewBox and fill with currentColor, and NOTICE lists them", () => {
  const notice = readFileSync(new URL('../NOTICE', import.meta.url), 'utf8');
  for (const name of ['libraryMusic', 'diamond', 'history', 'album', 'radio']) {
    assert.match(icons[name], /^<svg viewBox="0 -960 960 960"><path fill="currentColor" d="[^"]+"\/><\/svg>$/, name);
    assert.ok(notice.includes(name), 'NOTICE lists ' + name);
  }
});

const { stationLook } = await import('../app/js/features/music.js');
const station = name => ({ type: 'playlist', radio: '1', guid: 'tv.plex://station/' + name, title: name + ' Radio' });

test('each seen station name has its own look', () => {
  const cream = 'var(--cream)';
  assert.deepEqual(stationLook(station('library')), { bg: '#1f2a3c', symbol: 'libraryMusic', color: cream });
  assert.deepEqual(stationLook(station('deep-cuts')), { bg: '#26331f', symbol: 'diamond', color: cream });
  assert.deepEqual(stationLook(station('history')), { bg: '#3a3220', symbol: 'history', color: cream });
  assert.deepEqual(stationLook(station('album')), { bg: '#3a2523', symbol: 'album', color: cream });
});

test('an unknown name and an artist radio item get the default look', () => {
  const fallback = { bg: 'var(--raised)', symbol: 'radio', color: 'var(--coral)' };
  assert.deepEqual(stationLook(station('something-new')), fallback);
  assert.deepEqual(stationLook(station('constructor')), fallback);
  const artist = { type: 'playlist', radio: '1', key: '/library/metadata/5/station/abc', title: 'Boards of Canada Radio' };
  assert.deepEqual(stationLook(artist), fallback);
});

test('an item that is not a station has no look', () => {
  assert.equal(stationLook({ type: 'playlist', title: 'Road trip' }), null);
});

const { installFakeDom } = await import('./fake-dom.mjs');
const dom = installFakeDom();
const { initInput } = await import('../app/js/input.js');
initInput({ document: globalThis.document, raf: () => 0 });
const { session } = await import('../app/js/session.js');
const { createTile, fillTile } = await import('../app/js/ui/tile.js');

const imageRequests = [];
session.server = {
  image: (path, w, h) => {
    imageRequests.push(path);
    return 'http://plex' + path + '?w=' + w + '&h=' + h;
  },
};

test('a station tile shows its symbol on its colour with the title below and requests no image', () => {
  const tile = createTile('square', { caption: true });
  fillTile(tile, station('library'));
  const art = tile.el.find('tile-art');
  const svg = art.children[0];
  assert.equal(svg.tag, 'svg');
  assert.equal(svg.getAttribute('viewBox'), '0 -960 960 960');
  assert.equal(
    icons.libraryMusic,
    '<svg viewBox="0 -960 960 960"><path fill="currentColor" d="' + svg.children[0].getAttribute('d') + '"/></svg>',
  );
  assert.equal(art.style.background, '#1f2a3c');
  assert.equal(art.style.color, 'var(--cream)');
  assert.equal(art.style.display, '');
  assert.equal(tile.el.find('tile-cap').textContent, 'library Radio');
  assert.equal(tile.img._want, '', 'the cover is cleared, so nothing is requested');
});

test('a tile with a cover hides the art, also after it showed a station', () => {
  const tile = createTile('square', { caption: true });
  fillTile(tile, station('history'));
  fillTile(tile, { type: 'album', ratingKey: '1', title: 'Album', thumb: '/library/metadata/1/thumb/1' });
  assert.equal(tile.el.find('tile-art').style.display, 'none');
  assert.ok(tile.img._want.includes('/library/metadata/1/thumb/1'));
});

test('a tile refilled with another station changes its symbol and creates no node', () => {
  const tile = createTile('square', { caption: true });
  fillTile(tile, station('library'));
  const before = dom.created();
  fillTile(tile, station('deep-cuts'));
  fillTile(tile, station('history'));
  assert.equal(dom.created(), before);
  const path = tile.el.find('tile-art').children[0].children[0];
  assert.equal(icons.history, '<svg viewBox="0 -960 960 960"><path fill="currentColor" d="' + path.getAttribute('d') + '"/></svg>');
});
