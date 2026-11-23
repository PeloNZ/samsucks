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
