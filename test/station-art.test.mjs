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
