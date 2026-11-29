// createLibrary: one open library's state, with a fake server and an in-memory store. No DOM.
import assert from 'node:assert/strict';
import { test } from 'node:test';

const { createLibrary } = await import('../app/js/library.js');

const SORTS = [
  { key: 'titleSort', label: 'A–Z', natural: 'asc' },
  { key: 'addedAt', label: 'Recently added', natural: 'desc' },
  { key: 'rating', label: 'Critic rating', natural: 'desc' },
];
const FILTERS = [
  { id: 'unwatched', label: 'Unwatched only', kind: 'flag' },
  { id: 'genre', label: 'Genre', kind: 'value' },
];
const KEY = 'lib.7.srv.1';

function memoryStore(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    get: (key, fallback) => (data.has(key) ? data.get(key) : fallback),
    set(key, value) {
      if (value === undefined) data.delete(key);
      else data.set(key, value);
    },
  };
}

function fakeServer() {
  return {
    items: () => Promise.resolve({ total: 0, items: [] }),
    firstCharacters: () => Promise.resolve([]),
    filterValues: () => Promise.resolve([]),
  };
}

function make({ store = memoryStore(), sorts = SORTS, filters = FILTERS, server = fakeServer() } = {}) {
  const changes = [];
  const lib = createLibrary({ server, store, key: KEY, sectionKey: '1', itemType: 1, sorts, filters, onChange: what => changes.push(what) });
  return { lib, store, changes, server };
}

test('a library starts on its first sort in its natural direction, with no filter', () => {
  const { lib } = make();
  assert.equal(lib.view.sort, 'titleSort');
  assert.equal(lib.view.desc, false);
  assert.deepEqual(lib.view.filters, {});
  assert.deepEqual(lib.labels, { sort: 'A–Z ▲', filters: [] });
  assert.deepEqual(lib.params, { sort: 'titleSort' });
  assert.equal(lib.hasFilters, false);
  assert.equal(lib.canJumpByLetter, true);
});

test('flipDirection reverses the order, saves the view under the key and tells the screen', () => {
  const { lib, store, changes } = make();
  lib.flipDirection();
  assert.equal(lib.view.desc, true);
  assert.deepEqual(lib.params, { sort: 'titleSort:desc' });
  assert.equal(lib.canJumpByLetter, false);
  assert.deepEqual(store.get(KEY), { v: 1, sort: 'titleSort', desc: true, filters: {} });
  assert.ok(changes.includes('view'));
});

test('cycleSort moves to the next sort in its natural direction and wraps after the last', () => {
  const { lib } = make();
  lib.cycleSort();
  assert.deepEqual([lib.view.sort, lib.view.desc], ['addedAt', true]);
  assert.equal(lib.labels.sort, 'Recently added ▼');
  lib.cycleSort();
  lib.cycleSort();
  assert.deepEqual([lib.view.sort, lib.view.desc], ['titleSort', false]);
});

test('a saved view comes back, and its filters count as on', () => {
  const saved = { v: 1, sort: 'rating', desc: false, filters: { unwatched: true, genre: { key: '11', title: 'Comedy' } } };
  const { lib } = make({ store: memoryStore({ [KEY]: saved }) });
  assert.deepEqual(lib.params, { sort: 'rating', unwatched: '1', genre: '11' });
  assert.deepEqual(lib.labels.filters, ['Unwatched only', 'Comedy']);
  assert.equal(lib.hasFilters, true);
  lib.clearFilters();
  assert.equal(lib.hasFilters, false);
});

test('a stale or malformed saved view falls back to the default view', () => {
  for (const saved of [{ v: 2 }, { v: 1, sort: 'gone', desc: false, filters: {} }, { v: 1, sort: 'rating', desc: 'yes', filters: {} }, 'junk']) {
    const { lib } = make({ store: memoryStore({ [KEY]: saved }) });
    assert.equal(lib.view.sort, 'titleSort', JSON.stringify(saved));
  }
});

test('a store that throws leaves the library working on the default view', () => {
  const store = {
    get() {
      throw new Error('quota');
    },
    set() {
      throw new Error('quota');
    },
  };
  const { lib } = make({ store });
  assert.equal(lib.view.sort, 'titleSort');
  assert.doesNotThrow(() => lib.cycleSort());
  assert.equal(lib.view.sort, 'addedAt');
});

test('each library takes its own sorts: a second set gives a different default', () => {
  const albums = [{ key: 'artist.titleSort', label: 'Artist', natural: 'asc' }];
  const { lib } = make({ sorts: albums, filters: [] });
  assert.deepEqual(lib.params, { sort: 'artist.titleSort' });
  assert.equal(lib.hasFilters, false);
});
