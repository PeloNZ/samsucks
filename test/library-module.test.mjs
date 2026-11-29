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

const flush = () => new Promise(resolve => setImmediate(resolve));
const movie = n => ({ ratingKey: String(n), title: 'Movie ' + n });

// `total` items on the server. `held` makes each items answer wait for `release()`; `fail` makes the next answer fail.
function fakeServer({ total = 300, held = false } = {}) {
  const s = {
    itemCalls: [],
    pending: [],
    fail: 0,
    items(sectionKey, start, size, options) {
      s.itemCalls.push({ sectionKey, start, size, options });
      const answer = () => {
        if (s.fail > 0) {
          s.fail--;
          return Promise.reject(new Error('500'));
        }
        const items = [];
        for (let i = start; i < Math.min(total, start + size); i++) items.push(movie(i));
        return Promise.resolve({ total, items });
      };
      if (!held) return answer();
      return new Promise(resolve => s.pending.push(() => resolve(answer())));
    },
    release() {
      for (const go of s.pending.splice(0)) go();
      return flush();
    },
    firstCharacters: () => Promise.resolve([]),
    filterValues: () => Promise.resolve([]),
  };
  return s;
}

function make({ store = memoryStore(), sorts = SORTS, filters = FILTERS, server = fakeServer() } = {}) {
  const changes = [];
  const lib = createLibrary({
    server,
    store,
    key: KEY,
    sectionKey: '1',
    itemType: 1,
    sorts,
    filters,
    onChange: what => changes.push(what),
  });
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
  for (const saved of [
    { v: 2 },
    { v: 1, sort: 'gone', desc: false, filters: {} },
    { v: 1, sort: 'rating', desc: 'yes', filters: {} },
    'junk',
  ]) {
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

test('need() asks for the pages that cover a range, once each, with the view parameters and the item type', async () => {
  const { lib, server, changes } = make({ server: fakeServer() });
  lib.need(0, 10);
  lib.need(5, 150); // page 0 is loaded; page 1 is new
  await flush();
  assert.deepEqual(
    server.itemCalls.map(c => [c.sectionKey, c.start, c.size, c.options]),
    [
      ['1', 0, 140, { sort: 'titleSort', type: 1 }],
      ['1', 140, 140, { sort: 'titleSort', type: 1 }],
    ],
  );
  assert.equal(lib.total, 300);
  assert.equal(lib.item(141).title, 'Movie 141');
  assert.ok(changes.includes('page'));
});

test('a view change reloads from page 0, and an answer for the old view is ignored', async () => {
  const server = fakeServer({ held: true });
  const { lib } = make({ server });
  lib.reload();
  lib.cycleSort(); // reloads with the new sort
  await server.release();
  assert.deepEqual(
    server.itemCalls.map(c => c.options.sort),
    ['titleSort', 'addedAt:desc'],
  );
  assert.equal(lib.item(0).title, 'Movie 0');
  assert.equal(server.itemCalls.length, 2);
});

test('an answer for an older reload is ignored', async () => {
  const server = fakeServer({ held: true });
  const { lib, changes } = make({ server });
  lib.reload();
  const first = server.pending.shift();
  lib.reload();
  first();
  await flush();
  assert.equal(lib.item(0), undefined);
  assert.ok(!changes.includes('page'));
  await server.release();
  assert.equal(lib.item(0).title, 'Movie 0');
});

test('a failed page can be asked for again', async () => {
  const server = fakeServer();
  server.fail = 1;
  const { lib } = make({ server });
  lib.need(0, 10);
  await flush();
  assert.equal(lib.item(0), undefined);
  lib.need(0, 10);
  await flush();
  assert.equal(lib.item(0).title, 'Movie 0');
});

test('isEmpty: no item on page 0 with a filter on; no filter, or any item, is not empty', async () => {
  const saved = { v: 1, sort: 'titleSort', desc: false, filters: { unwatched: true } };
  const empty = make({ server: fakeServer({ total: 0 }), store: memoryStore({ [KEY]: saved }) });
  empty.lib.reload();
  await flush();
  assert.equal(empty.lib.isEmpty, true);
  const bare = make({ server: fakeServer({ total: 0 }) });
  bare.lib.reload();
  await flush();
  assert.equal(bare.lib.isEmpty, false);
  const some = make({ server: fakeServer({ total: 3 }), store: memoryStore({ [KEY]: saved }) });
  some.lib.reload();
  await flush();
  assert.equal(some.lib.isEmpty, false);
});

// A server whose letter index is `letters` ([{ title, size }]); with `heldLetters`, the answer waits for `releaseLetters()`.
function letterServer(letters, { heldLetters = false } = {}) {
  const server = fakeServer();
  server.letterCalls = [];
  server.letterPending = [];
  server.firstCharacters = (sectionKey, type) => {
    server.letterCalls.push({ sectionKey, type });
    if (!heldLetters) return Promise.resolve(letters);
    return new Promise(resolve => server.letterPending.push(() => resolve(letters)));
  };
  server.releaseLetters = () => {
    for (const go of server.letterPending.splice(0)) go();
    return flush();
  };
  return server;
}
const ABC = [
  { title: 'A', size: 10 },
  { title: 'B', size: 5 },
  { title: 'C', size: 20 },
];

test('letters load only on the first sort, ascending, with no filter; a jump then goes letter to letter and stops at both ends', async () => {
  const server = letterServer(ABC);
  const { lib, changes } = make({ server });
  lib.reload();
  await flush();
  assert.deepEqual(server.letterCalls, [{ sectionKey: '1', type: 1 }]);
  assert.ok(changes.includes('letters'));
  assert.deepEqual(lib.jump(0, 1), { index: 10, letter: 'B' });
  assert.deepEqual(lib.jump(12, 1), { index: 15, letter: 'C' });
  assert.deepEqual(lib.jump(20, 1), { index: 15, letter: 'C' });
  assert.deepEqual(lib.jump(12, -1), { index: 0, letter: 'A' });
  assert.deepEqual(lib.jump(3, -1), { index: 0, letter: 'A' });
  lib.flipDirection();
  await flush();
  assert.equal(server.letterCalls.length, 1);
  assert.equal(lib.jump(0, 1), null); // any other order jumps by page
});

test('a letters answer that lands after a sort change is ignored', async () => {
  const server = letterServer(ABC, { heldLetters: true });
  const { lib } = make({ server });
  lib.reload();
  lib.cycleSort();
  await server.releaseLetters();
  assert.equal(lib.jump(0, 1), null);
});

test('a letters answer that lands after a filter change is ignored', async () => {
  const server = letterServer(ABC, { heldLetters: true });
  const saved = { v: 1, sort: 'titleSort', desc: false, filters: {} };
  const { lib } = make({ server, store: memoryStore({ [KEY]: saved }) });
  lib.reload();
  lib.openPanel();
  lib.toggleFlag('unwatched');
  lib.closePanel();
  await server.releaseLetters();
  assert.equal(lib.jump(0, 1), null);
});

test('a failed letters answer leaves no letters and says nothing', async () => {
  const server = fakeServer();
  server.firstCharacters = () => Promise.reject(new Error('500'));
  const { lib } = make({ server });
  lib.reload();
  await flush();
  assert.equal(lib.jump(0, 1), null);
});

const GENRES = [
  { key: '11', title: 'Comedy' },
  { key: '12', title: 'Drama' },
];
const THREE = [
  { id: 'unwatched', label: 'Unwatched only', kind: 'flag' },
  { id: 'genre', label: 'Genre', kind: 'value' },
  { id: 'collection', label: 'Collection', kind: 'value' },
  { id: 'contentRating', label: 'Content rating', kind: 'value' },
];

// A server whose value lists are `values[id]`; a function value is called and may throw. With `heldLists` each list
// waits for `releaseLists()`.
function listServer(values, { heldLists = false } = {}) {
  const server = fakeServer();
  server.valueCalls = [];
  server.listPending = [];
  server.filterValues = (sectionKey, id) => {
    server.valueCalls.push({ sectionKey, id });
    const answer = () => (typeof values[id] === 'function' ? values[id]() : values[id] || []);
    if (!heldLists) {
      try {
        return Promise.resolve(answer());
      } catch (e) {
        return Promise.reject(e);
      }
    }
    return new Promise((resolve, reject) =>
      server.listPending.push(() => {
        try {
          resolve(answer());
        } catch (e) {
          reject(e);
        }
      }),
    );
  };
  server.releaseLists = () => {
    for (const go of server.listPending.splice(0)) go();
    return flush();
  };
  return server;
}

test('opening the panel asks for one list per value filter; lists show loading, then the values', async () => {
  const server = listServer({ genre: GENRES, collection: [], contentRating: [] }, { heldLists: true });
  const { lib, changes } = make({ server, filters: THREE });
  lib.openPanel();
  assert.equal(lib.open, true);
  assert.deepEqual(
    server.valueCalls.map(c => [c.sectionKey, c.id]),
    [
      ['1', 'genre'],
      ['1', 'collection'],
      ['1', 'contentRating'],
    ],
  );
  assert.equal(lib.lists.genre, 'loading');
  await server.releaseLists();
  assert.deepEqual(lib.lists.genre, GENRES);
  assert.ok(changes.includes('lists'));
});

test('a failed list reads error, and retryList asks again while the other lists keep working', async () => {
  let fails = 1;
  const server = listServer({
    genre: () => {
      if (fails-- > 0) throw new Error('500');
      return GENRES;
    },
    collection: [{ key: '31', title: 'Disney' }],
  });
  const { lib } = make({ server, filters: THREE });
  lib.openPanel();
  await flush();
  assert.equal(lib.lists.genre, 'error');
  assert.equal(lib.lists.collection.length, 1);
  lib.retryList('genre');
  await flush();
  assert.deepEqual(lib.lists.genre, GENRES);
});

test('stepValue moves a value filter through Any and the list; Any removes that filter and keeps the others', async () => {
  const server = listServer({ genre: GENRES, collection: [{ key: '31', title: 'Disney' }] });
  const { lib } = make({ server, filters: THREE });
  lib.openPanel();
  await flush();
  lib.stepValue('genre', 1);
  lib.stepValue('collection', 1);
  assert.deepEqual(lib.view.filters.genre, GENRES[0]);
  lib.stepValue('genre', 1);
  assert.deepEqual(lib.view.filters.genre, GENRES[1]);
  lib.stepValue('genre', 1); // stays on the last value
  assert.deepEqual(lib.view.filters.genre, GENRES[1]);
  lib.stepValue('genre', -1);
  lib.stepValue('genre', -1); // Any
  assert.equal(lib.view.filters.genre, undefined);
  assert.deepEqual(lib.view.filters.collection, { key: '31', title: 'Disney' });
});

test('three value filters set in the panel close into one items request and one save', async () => {
  const server = listServer({ genre: GENRES, collection: [{ key: '31', title: 'Disney' }], contentRating: [{ key: 'PG', title: 'PG' }] });
  const { lib, store } = make({ server, filters: THREE });
  lib.reload();
  await flush();
  const before = server.itemCalls.length;
  lib.openPanel();
  await flush();
  lib.stepValue('genre', 1);
  lib.stepValue('collection', 1);
  lib.stepValue('contentRating', 1);
  lib.closePanel();
  await flush();
  assert.equal(lib.open, false);
  assert.equal(server.itemCalls.length, before + 1);
  assert.deepEqual(server.itemCalls.at(-1).options, { sort: 'titleSort', genre: '11', collection: '31', contentRating: 'PG', type: 1 });
  assert.deepEqual(store.get(KEY).filters.genre, GENRES[0]);
});

test('closing with no change makes no request and no save, even after a flag goes on and off', async () => {
  const server = listServer({ genre: GENRES });
  const { lib, store } = make({ server, filters: THREE });
  lib.reload();
  await flush();
  const before = server.itemCalls.length;
  lib.openPanel();
  await flush();
  lib.toggleFlag('unwatched');
  lib.toggleFlag('unwatched');
  lib.closePanel();
  await flush();
  assert.equal(server.itemCalls.length, before);
  assert.equal(store.get(KEY), undefined);
});

test('clearFilters in the panel takes every filter off; closing reloads once', async () => {
  const saved = { v: 1, sort: 'titleSort', desc: false, filters: { unwatched: true, genre: GENRES[0] } };
  const server = listServer({ genre: GENRES });
  const { lib } = make({ server, filters: THREE, store: memoryStore({ [KEY]: saved }) });
  lib.reload();
  await flush();
  const before = server.itemCalls.length;
  lib.openPanel();
  await flush();
  lib.clearFilters();
  assert.deepEqual(lib.view.filters, {});
  assert.equal(server.itemCalls.length, before); // nothing reloads while the panel is open
  lib.closePanel();
  await flush();
  assert.equal(server.itemCalls.length, before + 1);
});

test('a list answer that lands after the panel closed is ignored', async () => {
  const server = listServer({ genre: GENRES }, { heldLists: true });
  const { lib } = make({ server, filters: THREE });
  lib.openPanel();
  lib.closePanel();
  await server.releaseLists();
  assert.equal(lib.lists.genre, undefined);
});

test('a saved value the server no longer lists is dropped, with one save and one reload', async () => {
  const saved = { v: 1, sort: 'titleSort', desc: false, filters: { genre: { key: '99', title: 'Gone' } } };
  const server = listServer({ genre: GENRES });
  const { lib, store } = make({ server, filters: THREE, store: memoryStore({ [KEY]: saved }) });
  lib.reload();
  await flush();
  const before = server.itemCalls.length;
  lib.openPanel();
  await flush();
  assert.equal(lib.view.filters.genre, undefined);
  assert.deepEqual(store.get(KEY).filters, {});
  assert.equal(server.itemCalls.length, before + 1);
  lib.closePanel(); // the drop is already saved: closing changes nothing more
  await flush();
  assert.equal(server.itemCalls.length, before + 1);
});

test('a value list request carries the item type of the library', async () => {
  const server = listServer({ genre: GENRES });
  const { lib } = make({ server, filters: THREE });
  const seen = [];
  const plain = server.filterValues;
  server.filterValues = (sectionKey, id, type) => {
    seen.push(type);
    return plain(sectionKey, id);
  };
  lib.openPanel();
  await flush();
  assert.deepEqual(seen, [1, 1, 1]);
});

test('a saved value dropped while the panel holds unsaved edits saves and loads the view without those edits', async () => {
  const saved = { v: 1, sort: 'titleSort', desc: false, filters: { genre: { key: '99', title: 'Gone' } } };
  const server = listServer({ genre: GENRES }, { heldLists: true });
  const { lib, store } = make({ server, filters: THREE, store: memoryStore({ [KEY]: saved }) });
  lib.reload();
  await flush();
  lib.openPanel();
  lib.toggleFlag('unwatched'); // an edit in the draft, before the genre list lands
  await server.releaseLists();
  assert.deepEqual(store.get(KEY).filters, {});
  assert.equal(server.itemCalls.at(-1).options.unwatched, undefined);
  assert.deepEqual(lib.labels.filters, []);
  assert.equal(lib.view.filters.unwatched, true); // the draft keeps the edit
  lib.toggleFlag('unwatched');
  lib.closePanel();
  await flush();
  assert.deepEqual(store.get(KEY).filters, {});
});

test('a store key without the lib. prefix is refused, because sign-out would not remove it', () => {
  assert.throws(
    () =>
      createLibrary({
        server: fakeServer(),
        store: memoryStore(),
        key: 'music.1',
        sectionKey: '1',
        itemType: 1,
        sorts: SORTS,
        filters: [],
        onChange() {},
      }),
    /lib\./,
  );
});
