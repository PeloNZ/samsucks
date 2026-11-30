import assert from 'node:assert/strict';
import { test } from 'node:test';

// Fakes for the browser globals the library screen and its imports touch.
class FakeEl {
  setAttribute(k, v) {
    this.attrs = this.attrs || {};
    this.attrs[k] = String(v);
  }
  constructor(tag) {
    this.tag = tag;
    this.className = '';
    this.children = [];
    this.textContent = '';
    this.innerHTML = '';
    this.style = {};
    const classes = () => new Set(this.className.split(' ').filter(Boolean));
    this.classList = {
      add: c => {
        this.className = [...classes().add(c)].join(' ');
      },
      remove: c => {
        const s = classes();
        s.delete(c);
        this.className = [...s].join(' ');
      },
      toggle: (c, on) => ((on === undefined ? !classes().has(c) : on) ? this.classList.add(c) : this.classList.remove(c)),
      contains: c => classes().has(c),
    };
  }
  removeAttribute() {}
  addEventListener() {}
  removeEventListener() {}
  load() {}
  pause() {}
  appendChild(c) {
    this.children.push(c);
    c.parentNode = this;
    return c;
  }
  removeChild(c) {
    this.children = this.children.filter(x => x !== c);
    c.parentNode = null;
    return c;
  }
  insertBefore(c) {
    return this.appendChild(c);
  }
  getContext(kind) {
    if (kind !== '2d') return null;
    return { createImageData: () => ({ data: { set() {} } }), putImageData() {} };
  }
  all(cls, found = []) {
    if (this.classList.contains(cls)) found.push(this);
    for (const c of this.children) c.all(cls, found);
    return found;
  }
  find(cls) {
    return this.all(cls)[0] || null;
  }
}
let created = 0;
globalThis.document = {
  createElement: tag => {
    created++;
    return new FakeEl(tag);
  },
  createElementNS: (ns, tag) => {
    created++;
    return new FakeEl(tag);
  },
  body: new FakeEl('body'),
  documentElement: new FakeEl('html'),
  addEventListener() {},
};
// Posters never finish loading here: the tests look at items and text, not pictures.
globalThis.Image = class {
  decode() {
    return new Promise(() => {});
  }
};
// In-memory storage; `open` empties it unless a test keeps it to re-open a library.
const memory = new Map();
globalThis.localStorage = {
  getItem: k => (memory.has(k) ? memory.get(k) : null),
  setItem: (k, v) => void memory.set(k, String(v)),
  removeItem: k => void memory.delete(k),
  key: i => [...memory.keys()][i] ?? null,
  get length() {
    return memory.size;
  },
};

const { LibraryScreen } = await import('../app/js/screens/library.js');
const { session } = await import('../app/js/session.js');
const router = await import('../app/js/router.js');
const { registry } = await import('../app/js/features/index.js');

const flush = () => new Promise(resolve => setImmediate(resolve));
const movie = n => ({ ratingKey: String(n), type: 'movie', title: 'Movie ' + n, thumb: '/t/' + n });
const MOVIES = Array.from({ length: 30 }, (_, i) => movie(i + 1));

// The server is a fake: this seam tests the screen, not Plex.
// `reply(call)` may return a promise; the default answers every items call at once.
const LISTS = {
  genre: [
    { key: '11', title: 'Comedy' },
    { key: '12', title: 'Drama' },
  ],
  contentRating: [
    { key: 'G', title: 'G' },
    { key: 'PG', title: 'PG' },
  ],
  collection: [{ key: '31', title: 'Disney' }],
};
function fakeServer({
  reply = () => ({ total: MOVIES.length, items: MOVIES }),
  letters = [],
  letterReply = null,
  values = call => LISTS[call.filterId],
} = {}) {
  const s = {
    itemCalls: [],
    letterCalls: [],
    valueCalls: [],
    filterValues(sectionId, filterId) {
      const call = { sectionId, filterId };
      s.valueCalls.push(call);
      try {
        return Promise.resolve(values(call));
      } catch (e) {
        return Promise.reject(e);
      }
    },
    image: path => 'img:' + path,
    items(sectionId, start, size, options) {
      const call = { sectionId, start, size, options };
      s.itemCalls.push(call);
      return Promise.resolve(reply(call));
    },
    // The letter index, as Server.firstCharacters answers it. `letters` and `letterReply` hold the Plex Directory shape.
    async firstCharacters(sectionKey, type) {
      s.letterCalls.push({ sectionKey, type });
      const mc = letterReply ? await letterReply() : { Directory: letters };
      return (mc.Directory || []).map(d => ({ title: d.title, size: d.size }));
    },
  };
  return s;
}

async function open(server, dir = { key: '1', title: 'Movies', type: 'movie' }, { keep = false } = {}) {
  if (!keep) memory.clear();
  session.userId = 7;
  session.server = Object.assign(server, { id: 'srv' });
  const screen = LibraryScreen(dir);
  await flush();
  return screen;
}

const header = screen => screen.el.find('lib-sort').textContent;
const last = server => server.itemCalls[server.itemCalls.length - 1];

test('Play and Play/Pause on a library with no item are left to the app, so the stored queue can resume', async () => {
  const screen = await open(fakeServer({ reply: () => ({ total: 0, items: [] }) }));
  assert.equal(screen.onKey('play'), false);
  assert.equal(screen.onKey('playpause'), false);
});

test('the header shows the field and direction; green flips it and the next items request carries it', async () => {
  const server = fakeServer();
  const screen = await open(server);
  assert.equal(header(screen), 'A–Z ▲');
  assert.equal(last(server).options.sort, 'titleSort');

  assert.equal(screen.onKey('green'), true);
  await flush();
  assert.equal(header(screen), 'A–Z ▼');
  assert.equal(last(server).options.sort, 'titleSort:desc');
  assert.equal(last(server).start, 0);
});

test('yellow cycles the field and resets the direction to the field natural one', async () => {
  const server = fakeServer();
  const screen = await open(server);
  screen.onKey('green'); // A–Z descending
  await flush();
  screen.onKey('yellow'); // Recently added: natural direction is descending
  await flush();
  assert.equal(header(screen), 'Recently added ▼');
  assert.equal(last(server).options.sort, 'addedAt:desc');
  screen.onKey('green');
  await flush();
  assert.equal(header(screen), 'Recently added ▲');
  assert.equal(last(server).options.sort, 'addedAt');
  screen.onKey('yellow');
  screen.onKey('yellow');
  screen.onKey('yellow'); // wraps to A–Z: natural direction is ascending
  await flush();
  assert.equal(header(screen), 'A–Z ▲');
  assert.equal(last(server).options.sort, 'titleSort');
});

test('a response that arrives for an old sort is ignored', async () => {
  const pending = [];
  const server = fakeServer({
    reply: call => new Promise(resolve => pending.push({ call, resolve })),
  });
  const screen = await open(server);
  screen.onKey('green');
  await flush();
  assert.equal(pending.length, 2);
  const fresh = [{ ...movie(1), title: 'Fresh' }];
  const stale = [{ ...movie(1), title: 'Stale' }];
  pending[1].resolve({ total: 1, items: fresh });
  await flush();
  pending[0].resolve({ total: 99, items: stale });
  await flush();
  assert.match(screen.el.find('lib-focus').textContent, /^Fresh/);
  assert.match(screen.el.find('lib-count').textContent, /^1 /);
});

test('a reload returns focus to the first item', async () => {
  const server = fakeServer();
  const screen = await open(server);
  for (const k of ['right', 'right', 'down']) screen.onKey(k);
  assert.match(screen.el.find('lib-focus').textContent, /^Movie 10/);
  screen.onKey('green');
  await flush();
  assert.match(screen.el.find('lib-focus').textContent, /^Movie 1 /);
});

test('a reload creates no DOM node', async () => {
  const server = fakeServer();
  const screen = await open(server);
  const before = created;
  const calls = server.itemCalls.length;
  screen.onKey('green');
  await flush();
  screen.onKey('yellow');
  await flush();
  assert.equal(server.itemCalls.length, calls + 2, 'each key reloaded the grid');
  assert.equal(created, before);
});

test('CH jumps by letter for A–Z ascending and by page for every other order', async () => {
  const letters = [
    { size: 10, key: 'A', title: 'A' },
    { size: 10, key: 'B', title: 'B' },
    { size: 10, key: 'T', title: 'T' },
  ];
  const server = fakeServer({ letters });
  const screen = await open(server);
  const focus = () => screen.el.find('lib-focus').textContent;
  screen.onKey('pagedown');
  assert.equal(focus(), 'B');
  screen.onKey('pageup');
  assert.equal(focus(), 'A');

  screen.onKey('green'); // A–Z descending: by page, three rows of seven
  await flush();
  screen.onKey('pagedown');
  assert.match(focus(), /^Movie 22 /);

  screen.onKey('green'); // ascending again: the letters work again
  await flush();
  screen.onKey('pagedown');
  assert.equal(focus(), 'B');

  screen.onKey('yellow'); // Recently added: by page
  await flush();
  screen.onKey('pagedown');
  assert.match(focus(), /^Movie 22 /);
});

test('a letters answer that arrives after the sort changed is ignored', async () => {
  const pending = [];
  const server = fakeServer({ letterReply: () => new Promise(resolve => pending.push(resolve)) });
  const screen = await open(server);
  screen.onKey('green'); // A–Z descending: jumps by page
  await flush();
  pending[0]({
    Directory: [
      { size: 10, key: 'A', title: 'A' },
      { size: 10, key: 'B', title: 'B' },
    ],
  });
  await flush();
  screen.onKey('pagedown');
  assert.match(screen.el.find('lib-focus').textContent, /^Movie 22 /);
});

test('a letters answer that arrives after a filter change is ignored', async () => {
  const pending = [];
  const server = fakeServer({ letterReply: () => new Promise(resolve => pending.push(resolve)) });
  const screen = await open(server);
  screen.onKey('blue');
  screen.onKey('enter'); // Unwatched only
  screen.onKey('back');
  await flush();
  pending[0]({
    Directory: [
      { size: 10, key: 'A', title: 'A' },
      { size: 10, key: 'B', title: 'B' },
    ],
  });
  await flush();
  screen.onKey('pagedown');
  assert.match(screen.el.find('lib-focus').textContent, /^Movie 22 /);
});

const panelOpen = screen => screen.el.find('lib-panel').classList.contains('open');

test('blue opens the filter panel; Enter toggles Unwatched only; Back closes it and one items request carries unwatched=1', async () => {
  const server = fakeServer();
  const screen = await open(server);
  const calls = server.itemCalls.length;
  assert.equal(screen.onKey('blue'), true);
  assert.equal(panelOpen(screen), true);
  assert.equal(screen.el.find('lib-panel').all('lib-row')[0].textContent, 'Unwatched only');
  screen.onKey('enter');
  await flush();
  assert.equal(server.itemCalls.length, calls, 'no request while the panel is open');
  assert.equal(screen.onKey('back'), true);
  await flush();
  assert.equal(panelOpen(screen), false);
  assert.equal(server.itemCalls.length, calls + 1);
  assert.equal(last(server).options.unwatched, '1');
});

const filterOn = async (screen, key = 'enter') => {
  screen.onKey('blue');
  screen.onKey(key);
  screen.onKey('back');
  await flush();
};
const EMPTY = { total: 0, items: [] };

test('the header lists the active filter; Clear filters removes it and reloads', async () => {
  const server = fakeServer();
  const screen = await open(server);
  assert.equal(screen.el.find('lib-active').textContent, '');
  await filterOn(screen);
  assert.equal(screen.el.find('lib-active').textContent, 'Unwatched only');
  const calls = server.itemCalls.length;
  screen.onKey('blue');
  for (let i = 0; i < 4; i++) screen.onKey('down');
  screen.onKey('enter'); // Clear filters
  screen.onKey('blue');
  await flush();
  assert.equal(screen.el.find('lib-active').textContent, '');
  assert.equal(server.itemCalls.length, calls + 1);
  assert.equal(last(server).options.unwatched, undefined);
});

test('a TV section names the filter "Unwatched episodes left"', async () => {
  const screen = await open(fakeServer(), { key: '2', title: 'TV Shows', type: 'show' });
  assert.equal(screen.el.find('lib-panel').all('lib-row')[0].textContent, 'Unwatched episodes left');
  await filterOn(screen);
  assert.equal(screen.el.find('lib-active').textContent, 'Unwatched episodes left');
});

test('an empty result with a filter shows "Nothing matches" and the filters; Enter on Clear filters recovers', async () => {
  const server = fakeServer({ reply: call => (call.options.unwatched ? EMPTY : { total: MOVIES.length, items: MOVIES }) });
  const screen = await open(server);
  const empty = screen.el.find('lib-empty');
  assert.equal(empty.classList.contains('hidden'), true);
  await filterOn(screen);
  assert.equal(empty.classList.contains('hidden'), false);
  assert.match(empty.find('lib-empty-title').textContent, /Nothing matches/);
  assert.match(empty.find('lib-empty-filters').textContent, /Unwatched only/);
  assert.equal(empty.find('lib-empty-clear').textContent, 'Clear filters');
  assert.equal(screen.onKey('enter'), true);
  await flush();
  assert.equal(empty.classList.contains('hidden'), true);
  assert.equal(last(server).options.unwatched, undefined);
  assert.match(screen.el.find('lib-focus').textContent, /^Movie 1 /);
});

test('a total with no items counts as empty', async () => {
  const server = fakeServer({ reply: call => (call.options.unwatched ? { total: 5, items: [] } : { total: 30, items: MOVIES }) });
  const screen = await open(server);
  await filterOn(screen);
  assert.equal(screen.el.find('lib-empty').classList.contains('hidden'), false);
});

test('an empty library with no filter keeps today behaviour: no empty state', async () => {
  const screen = await open(fakeServer({ reply: () => EMPTY }));
  assert.equal(screen.el.find('lib-empty').classList.contains('hidden'), true);
  assert.equal(screen.el.find('lib-count').textContent, '0 movies');
});

test('the count uses the singular noun for a total of 1 and the plural otherwise', async () => {
  const cases = [
    [
      { key: '1', title: 'Movies', type: 'movie' },
      [
        [0, '0 movies'],
        [1, '1 movie'],
        [2, '2 movies'],
      ],
    ],
    [
      { key: '2', title: 'TV Shows', type: 'show' },
      [
        [0, '0 shows'],
        [1, '1 show'],
        [2, '2 shows'],
      ],
    ],
  ];
  for (const [dir, rows] of cases) {
    for (const [total, text] of rows) {
      const screen = await open(fakeServer({ reply: () => ({ total, items: MOVIES.slice(0, total) }) }), dir);
      assert.equal(screen.el.find('lib-count').textContent, text);
    }
  }
});

test('the hint names blue Filters, and hides it for a section that declares no filters', async () => {
  const withFilters = await open(fakeServer());
  assert.match(withFilters.el.find('lib-hint').innerHTML, /key-blue[\s\S]*Filters/);
  const entry = registry.section({ type: 'show' });
  const saved = entry.filters;
  entry.filters = [];
  try {
    const none = await open(fakeServer(), { key: '2', title: 'TV Shows', type: 'show' });
    assert.doesNotMatch(none.el.find('lib-hint').innerHTML, /key-blue/);
    assert.equal(none.onKey('blue'), false);
  } finally {
    entry.filters = saved;
  }
});

test('moving in the panel and toggling a filter creates no DOM node', async () => {
  const screen = await open(fakeServer());
  screen.onKey('blue');
  const before = created;
  for (const k of ['down', 'up', 'down', 'enter', 'up', 'enter']) screen.onKey(k);
  assert.equal(created, before);
});

test('a response for an old filter state is ignored', async () => {
  const pending = [];
  const server = fakeServer({ reply: call => new Promise(resolve => pending.push({ call, resolve })) });
  const screen = await open(server);
  await filterOn(screen);
  assert.equal(pending.length, 2);
  pending[1].resolve({ total: 1, items: [{ ...movie(1), title: 'Fresh' }] });
  await flush();
  pending[0].resolve({ total: 99, items: [{ ...movie(1), title: 'Stale' }] });
  await flush();
  assert.match(screen.el.find('lib-focus').textContent, /^Fresh/);
  assert.match(screen.el.find('lib-count').textContent, /^1 /);
});

test('closing the panel with no change makes no request', async () => {
  const server = fakeServer();
  const screen = await open(server);
  const calls = server.itemCalls.length;
  screen.onKey('blue');
  screen.onKey('enter');
  screen.onKey('enter'); // on, then off: the state is as it was
  screen.onKey('blue');
  await flush();
  assert.equal(server.itemCalls.length, calls);
});

test('the empty state clears the focus line and hides the grid', async () => {
  const server = fakeServer({ reply: call => (call.options.unwatched ? EMPTY : { total: MOVIES.length, items: MOVIES }) });
  const screen = await open(server);
  assert.match(screen.el.find('lib-focus').textContent, /^Movie 1 /);
  await filterOn(screen);
  assert.equal(screen.el.find('lib-focus').textContent, '');
  assert.equal(screen.el.find('grid').classList.contains('hidden'), true);
  screen.onKey('enter');
  await flush();
  assert.equal(screen.el.find('grid').classList.contains('hidden'), false);
});

const rowTexts = screen =>
  screen.el
    .find('lib-panel')
    .all('lib-row')
    .map(r => r.textContent);

test('opening the panel asks for one value list per filter, and the rows fill when the answers arrive', async () => {
  const pending = {};
  const server = fakeServer({
    values: call =>
      new Promise(resolve => {
        pending[call.filterId] = resolve;
      }),
  });
  const screen = await open(server);
  assert.equal(server.valueCalls.length, 0, 'the library does not load lists');
  screen.onKey('blue');
  assert.deepEqual(
    server.valueCalls.map(c => [c.sectionId, c.filterId]),
    [
      ['1', 'genre'],
      ['1', 'contentRating'],
      ['1', 'collection'],
    ],
  );
  assert.equal(panelOpen(screen), true);
  assert.deepEqual(rowTexts(screen), ['Unwatched only', 'Genre', 'Content rating', 'Collection', 'Clear filters']);
  for (const id of Object.keys(pending)) pending[id](LISTS[id]);
  await flush();
  assert.deepEqual(rowTexts(screen), ['Unwatched only', 'Genre: Any', 'Content rating: Any', 'Collection: Any', 'Clear filters']);
});

// Moves the panel focus to the row at `index`, from the first row.
const chooseOnRow = (screen, index, presses) => {
  for (let i = 0; i < index; i++) screen.onKey('down');
  for (let i = 0; i < presses; i++) screen.onKey('right');
  for (let i = 0; i < index; i++) screen.onKey('up');
};

test('choosing a genre, a rating and a collection closes into one items request with all three', async () => {
  const server = fakeServer();
  const screen = await open(server);
  const calls = server.itemCalls.length;
  screen.onKey('blue');
  await flush();
  chooseOnRow(screen, 1, 2); // Drama
  chooseOnRow(screen, 2, 2); // PG
  chooseOnRow(screen, 3, 1); // Disney
  assert.deepEqual(rowTexts(screen), ['Unwatched only', 'Genre: Drama', 'Content rating: PG', 'Collection: Disney', 'Clear filters']);
  assert.equal(server.itemCalls.length, calls, 'no request while the panel is open');
  screen.onKey('back');
  await flush();
  assert.equal(server.itemCalls.length, calls + 1);
  assert.equal(last(server).options.genre, '12');
  assert.equal(last(server).options.contentRating, 'PG');
  assert.equal(last(server).options.collection, '31');
  assert.equal(screen.el.find('lib-active').textContent, 'Drama · PG · Disney');
});

test('turning a filter off and on again in one panel visit makes no request and no save, whatever the key order', async () => {
  const server = fakeServer();
  const screen = await open(server);
  screen.onKey('blue');
  await flush();
  screen.onKey('enter'); // Unwatched only on
  chooseOnRow(screen, 1, 2); // Drama
  screen.onKey('back');
  await flush();
  const calls = server.itemCalls.length;
  const saved = memory.get('ss.lib.7.srv.1');
  screen.onKey('blue');
  await flush();
  screen.onKey('enter'); // off: the key leaves the filters
  screen.onKey('enter'); // on: the key comes back last, after genre
  screen.onKey('back');
  await flush();
  assert.equal(server.itemCalls.length, calls);
  assert.equal(memory.get('ss.lib.7.srv.1'), saved);
});

test('a failed list shows a message on its row; Enter retries; the other rows keep working', async () => {
  let failGenre = true;
  const server = fakeServer({
    values: call => {
      if (call.filterId === 'genre' && failGenre) throw new Error('offline');
      return LISTS[call.filterId];
    },
  });
  const screen = await open(server);
  screen.onKey('blue');
  await flush();
  assert.match(rowTexts(screen)[1], /^Genre: Could not load/);
  assert.equal(rowTexts(screen)[2], 'Content rating: Any');
  chooseOnRow(screen, 2, 2); // PG still works
  assert.equal(rowTexts(screen)[2], 'Content rating: PG');
  failGenre = false;
  screen.onKey('down');
  screen.onKey('enter'); // retry
  await flush();
  assert.equal(server.valueCalls.filter(c => c.filterId === 'genre').length, 2);
  assert.equal(rowTexts(screen)[1], 'Genre: Any');
});

test('Any removes one filter and keeps the others', async () => {
  const server = fakeServer();
  const screen = await open(server);
  screen.onKey('blue');
  await flush();
  chooseOnRow(screen, 1, 1); // Comedy
  chooseOnRow(screen, 2, 2); // PG
  screen.onKey('back');
  await flush();
  screen.onKey('blue');
  await flush();
  screen.onKey('down');
  screen.onKey('down'); // Content rating
  screen.onKey('left');
  screen.onKey('left'); // PG -> G -> Any
  screen.onKey('back');
  await flush();
  assert.equal(last(server).options.genre, '11');
  assert.equal(last(server).options.contentRating, undefined);
  assert.equal(screen.el.find('lib-active').textContent, 'Comedy');
});

test('a list answer that arrives after the panel closed is ignored', async () => {
  const pending = [];
  const server = fakeServer({ values: call => new Promise(resolve => pending.push({ call, resolve })) });
  const screen = await open(server);
  screen.onKey('blue');
  screen.onKey('back');
  screen.onKey('blue'); // second open: three new requests
  assert.equal(pending.length, 6);
  pending[0].resolve(LISTS.genre); // answer to the first open
  await flush();
  assert.equal(rowTexts(screen)[1], 'Genre', 'the old answer does not fill the row');
  pending[3].resolve(LISTS.genre);
  await flush();
  assert.equal(rowTexts(screen)[1], 'Genre: Any');
});

test('a change is written under the key for the active user, server and section', async () => {
  const screen = await open(fakeServer());
  screen.onKey('green');
  await flush();
  assert.deepEqual(JSON.parse(memory.get('ss.lib.7.srv.1')), { v: 1, sort: 'titleSort', desc: true, filters: {} });
});

test('re-opening the library applies the saved sort, direction and filters on the first items request', async () => {
  const first = await open(fakeServer());
  first.onKey('yellow'); // Recently added
  first.onKey('green'); // ascending
  first.onKey('blue');
  await flush();
  first.onKey('down'); // Genre row
  first.onKey('right'); // Comedy
  first.onKey('back');
  await flush();

  const server = fakeServer();
  const second = await open(server, undefined, { keep: true });
  assert.equal(server.itemCalls[0].options.sort, 'addedAt');
  assert.equal(server.itemCalls[0].options.genre, '11');
  assert.equal(header(second), 'Recently added ▲');
});

test('a second Home user reads their own state, and a user with none gets the default', async () => {
  const one = await open(fakeServer());
  one.onKey('green');
  await flush();
  const server = fakeServer();
  session.userId = 8;
  session.server = Object.assign(server, { id: 'srv' });
  const two = LibraryScreen({ key: '1', title: 'Movies', type: 'movie' });
  await flush();
  assert.equal(server.itemCalls[0].options.sort, 'titleSort');
  assert.equal(header(two), 'A–Z ▲');
  const back = fakeServer();
  await open(back, undefined, { keep: true });
  assert.equal(back.itemCalls[0].options.sort, 'titleSort:desc');
});

test('a saved shape that is stale or malformed falls back to the default state', async () => {
  const bad = [
    '{not json',
    JSON.stringify({ v: 0, sort: 'addedAt', desc: true, filters: {} }),
    JSON.stringify({ v: 1, sort: 'nonsense', desc: true, filters: {} }),
    JSON.stringify({ v: 1, sort: 'addedAt', desc: 'yes', filters: {} }),
    JSON.stringify({ v: 1, sort: 'addedAt', desc: true, filters: { genre: 5 } }),
    JSON.stringify({ v: 1, sort: 'addedAt', desc: true, filters: { unknown: true } }),
    'null',
    '42',
  ];
  for (const raw of bad) {
    const server = fakeServer();
    memory.set('ss.lib.7.srv.1', raw);
    const screen = await open(server, undefined, { keep: true });
    assert.equal(server.itemCalls[0].options.sort, 'titleSort', raw);
    assert.equal(server.itemCalls[0].options.genre, undefined, raw);
    assert.equal(header(screen), 'A–Z ▲', raw);
  }
});

test('a saved genre the server no longer lists is dropped when the lists load, with one reload', async () => {
  memory.set(
    'ss.lib.7.srv.1',
    JSON.stringify({
      v: 1,
      sort: 'titleSort',
      desc: false,
      filters: { genre: { key: '99', title: 'Gone' }, contentRating: { key: 'PG', title: 'PG' } },
    }),
  );
  const server = fakeServer();
  const screen = await open(server, undefined, { keep: true });
  assert.equal(server.itemCalls.length, 1);
  assert.equal(server.itemCalls[0].options.genre, '99');
  screen.onKey('blue');
  await flush();
  assert.equal(server.itemCalls.length, 2, 'one reload');
  assert.equal(last(server).options.genre, undefined);
  assert.equal(last(server).options.contentRating, 'PG');
  assert.deepEqual(JSON.parse(memory.get('ss.lib.7.srv.1')).filters, { contentRating: { key: 'PG', title: 'PG' } });
  screen.onKey('back');
  await flush();
  assert.equal(server.itemCalls.length, 2, 'closing the panel adds no request');
});

test('storage that throws or is full leaves the library working with the default state', async () => {
  const real = globalThis.localStorage;
  const broken = () => {
    throw new Error('QuotaExceededError');
  };
  globalThis.localStorage = { getItem: broken, setItem: broken, removeItem: broken, key: broken, length: 1 };
  try {
    const server = fakeServer();
    const screen = await open(server);
    assert.equal(server.itemCalls[0].options.sort, 'titleSort');
    screen.onKey('green');
    await flush();
    assert.equal(last(server).options.sort, 'titleSort:desc');
    assert.equal(header(screen), 'A–Z ▼');
  } finally {
    globalThis.localStorage = real;
  }
});

test('sign-out removes every saved library entry and keeps unrelated keys', async () => {
  const { signOut } = await import('../app/js/session.js');
  memory.clear();
  memory.set('ss.lib.7.srv.1', '{}');
  memory.set('ss.lib.8.other.2', '{}');
  memory.set('ss.unrelated', '1');
  signOut();
  assert.deepEqual([...memory.keys()], ['ss.unrelated']);
});

test('a CH letter jump keeps its letter in the focus line when the page it lands on arrives later', async () => {
  const many = Array.from({ length: 300 }, (_, i) => ({ ...MOVIES[0], ratingKey: 'm' + i, title: 'Movie ' + i }));
  const server = fakeServer({
    reply: call => ({ total: 300, items: many.slice(call.start, call.start + call.size) }),
    letters: [
      { size: 200, key: 'A', title: 'A' },
      { size: 100, key: 'B', title: 'B' },
    ],
  });
  const screen = await open(server);
  screen.onKey('pagedown'); // to B, at index 200: page 1 is not loaded yet
  assert.equal(screen.el.find('lib-focus').textContent, 'B');
  await flush();
  assert.equal(screen.el.find('lib-focus').textContent, 'B');
});

test('moving into a page that lands later fills the focus line when it lands', async () => {
  const many = Array.from({ length: 300 }, (_, i) => ({ ...MOVIES[0], ratingKey: 'm' + i, title: 'Movie ' + i }));
  const server = fakeServer({ reply: call => ({ total: 300, items: many.slice(call.start, call.start + call.size) }) });
  const screen = await open(server);
  screen.onKey('green'); // descending: CH jumps by page
  await flush();
  for (let i = 0; i < 30; i++) screen.onKey('pagedown'); // far past page 0, before later pages land
  await flush();
  assert.match(screen.el.find('lib-focus').textContent, /^Movie \d+ /);
});

test('a CH letter leaves the focus line when the sort changes; page 0 then fills it', async () => {
  const server = fakeServer({
    letters: [
      { size: 10, key: 'A', title: 'A' },
      { size: 20, key: 'B', title: 'B' },
    ],
  });
  const screen = await open(server);
  screen.onKey('pagedown');
  assert.equal(screen.el.find('lib-focus').textContent, 'B');
  screen.onKey('yellow');
  await flush();
  assert.match(screen.el.find('lib-focus').textContent, /^Movie 1 /);
});

test('Play on a focused movie tile with music stopped plays the video', async () => {
  const screen = await open(fakeServer());
  router.init({ appendChild() {}, removeChild() {} });
  assert.equal(screen.onKey('play'), true);
  assert.equal(router.top().name, 'player');
});
