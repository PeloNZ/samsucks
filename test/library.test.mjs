import assert from 'node:assert/strict';
import { test } from 'node:test';

// Fakes for the browser globals the library screen and its imports touch.
class FakeEl {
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
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };

const { LibraryScreen } = await import('../app/js/screens/library.js');
const { session } = await import('../app/js/session.js');

const flush = () => new Promise(resolve => setImmediate(resolve));
const movie = n => ({ ratingKey: String(n), type: 'movie', title: 'Movie ' + n, thumb: '/t/' + n });
const MOVIES = Array.from({ length: 30 }, (_, i) => movie(i + 1));

// The server is a fake: this seam tests the screen, not Plex.
// `reply(call)` may return a promise; the default answers every items call at once.
function fakeServer({ reply = () => ({ total: MOVIES.length, items: MOVIES }), letters = [] } = {}) {
  const s = {
    itemCalls: [],
    getCalls: [],
    image: path => 'img:' + path,
    items(sectionId, start, size, options) {
      const call = { sectionId, start, size, options };
      s.itemCalls.push(call);
      return Promise.resolve(reply(call));
    },
    async get(path, params) {
      s.getCalls.push({ path, params });
      return { Directory: letters };
    },
  };
  return s;
}

async function open(server, dir = { key: '1', title: 'Movies', type: 'movie' }) {
  session.server = server;
  const screen = LibraryScreen(dir);
  await flush();
  return screen;
}

const header = screen => screen.el.find('lib-sort').textContent;
const last = server => server.itemCalls[server.itemCalls.length - 1];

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
