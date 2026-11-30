import assert from 'node:assert/strict';
import { mock, test } from 'node:test';

// Fakes for the browser globals the Home screen and its imports touch.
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
  // Setting innerHTML replaces the content, as in a browser.
  set innerHTML(html) {
    this._html = html;
    this.children = [];
  }
  get innerHTML() {
    return this._html || '';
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
const requestedArt = [];
globalThis.Image = class {
  set src(url) {
    requestedArt.push(url);
  }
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

const { HomeScreen } = await import('../app/js/screens/home.js');
const { session } = await import('../app/js/session.js');
const router = await import('../app/js/router.js');

const flush = () => new Promise(resolve => setImmediate(resolve));
const hub = {
  hubIdentifier: 'home.movies',
  title: 'Movies',
  type: 'movie',
  Metadata: [{ ratingKey: '1', type: 'movie', title: 'Alien', thumb: '/t/1' }],
};
const cacheKey = (userId, serverId) => 'ss.homeCache.' + userId + '.' + serverId;

// The server is a fake: this seam tests the screen, not Plex.
function fakeServer(id, answer, sections = []) {
  return { id, name: id, image: path => 'img:' + path, sections: () => Promise.resolve(sections), hubs: () => answer };
}

test('a load that ends after a user switch writes under the user it started with', async () => {
  memory.clear();
  let answer;
  session.userId = 1;
  session.server = fakeServer(
    'srvA',
    new Promise(resolve => {
      answer = resolve;
    }),
  );
  HomeScreen();
  // The switch lands while the load waits, then the answer arrives.
  session.userId = 2;
  session.server = fakeServer('srvB', Promise.resolve([]));
  answer([hub]);
  await flush();
  assert.equal(memory.has(cacheKey(2, 'srvB')), false);
  assert.equal(JSON.parse(memory.get(cacheKey(1, 'srvA'))).hubs[0].Metadata[0].title, 'Alien');
});

test('a load that ends after a user switch paints nothing', async () => {
  memory.clear();
  let answer;
  session.userId = 1;
  session.server = fakeServer(
    'srvA',
    new Promise(resolve => {
      answer = resolve;
    }),
  );
  const screen = HomeScreen();
  session.userId = 2;
  session.server = fakeServer('srvB', Promise.resolve([]));
  answer([hub]);
  await flush();
  assert.equal(screen.el.find('hero-title').textContent, '');
  assert.equal(screen.el.all('row').length, 0);
});

test('a load that ends after the screen is destroyed paints nothing', async () => {
  memory.clear();
  let answer;
  session.userId = 1;
  session.server = fakeServer(
    'srvA',
    new Promise(resolve => {
      answer = resolve;
    }),
  );
  const screen = HomeScreen();
  screen.destroy();
  answer([hub]);
  await flush();
  assert.equal(screen.el.find('hero-title').textContent, '');
  assert.equal(screen.el.all('row').length, 0);
});

test('leaving the screen cancels the hero art that was waiting to load', async () => {
  memory.clear();
  requestedArt.length = 0;
  session.userId = 1;
  // The item has its own art path, so a hero request differs from the tile's poster request.
  const withArt = { ...hub, Metadata: [{ ...hub.Metadata[0], art: '/a/1' }] };
  session.server = fakeServer('srvA', Promise.resolve([withArt]));
  mock.timers.enable({ apis: ['setTimeout'] });
  const screen = HomeScreen();
  await flush();
  screen.destroy();
  mock.timers.tick(1000);
  mock.timers.reset();
  assert.deepEqual(
    requestedArt.filter(url => url.includes('/a/1')),
    [],
  );
});

test('a load that ends after the screen is destroyed writes no cache entry', async () => {
  memory.clear();
  let answer;
  session.userId = 1;
  session.server = fakeServer(
    'srvA',
    new Promise(resolve => {
      answer = resolve;
    }),
  );
  const screen = HomeScreen();
  screen.destroy();
  answer([hub]);
  await flush();
  assert.equal(memory.has(cacheKey(1, 'srvA')), false);
});

test('a load with no switch writes its own entry', async () => {
  memory.clear();
  session.userId = 1;
  session.server = fakeServer('srvA', Promise.resolve([hub]));
  HomeScreen();
  await flush();
  assert.equal(JSON.parse(memory.get(cacheKey(1, 'srvA'))).hubs[0].title, 'Movies');
});

test('the top bar has the libraries, then search and settings, with no Home item', async () => {
  memory.clear();
  session.userId = 1;
  session.server = fakeServer('srvA', Promise.resolve([hub]), [{ title: 'Movies' }, { title: 'TV Shows' }]);
  const screen = HomeScreen();
  await flush();
  const items = screen.el.all('nav-item');
  assert.deepEqual(
    items.filter(n => !n.classList.contains('nav-icon')).map(n => n.children[0].textContent),
    ['Movies', 'TV Shows'],
  );
  assert.equal(items.filter(n => n.classList.contains('nav-icon')).length, 2);
});

test('the top bar does not show the server name', async () => {
  memory.clear();
  session.userId = 1;
  session.server = fakeServer('Living Room PMS', Promise.resolve([hub]), [{ title: 'Movies' }]);
  const screen = HomeScreen();
  await flush();
  const texts = [];
  const walk = e => {
    texts.push(e.textContent);
    e.children.forEach(walk);
  };
  walk(screen.el.find('topbar'));
  assert.equal(texts.includes('Living Room PMS'), false);
});

test('going up from the first row focuses the first library', async () => {
  memory.clear();
  session.userId = 1;
  session.server = fakeServer('srvA', Promise.resolve([hub]), [{ title: 'Movies' }, { title: 'TV Shows' }]);
  const screen = HomeScreen();
  await flush();
  screen.onKey('up');
  const focused = screen.el.all('nav-item').filter(n => n.classList.contains('focus'));
  assert.equal(focused.length, 1);
  assert.equal(focused[0], screen.el.all('nav-item')[0]);
  assert.equal(focused[0].children[0].textContent, 'Movies');
});

test('Play and Play/Pause with no tile focused are left to the app, so the stored queue can resume', async () => {
  memory.clear();
  session.userId = 1;
  session.server = fakeServer('srvA', Promise.resolve([hub]), [{ title: 'Movies' }]);
  const screen = HomeScreen();
  await flush();
  screen.onKey('up'); // the top bar has the focus
  assert.equal(screen.onKey('play'), false);
  assert.equal(screen.onKey('playpause'), false);
});

test('libraries that arrive while the top bar has focus do not move the focus off its item', async () => {
  memory.clear();
  session.userId = 1;
  let libraries;
  session.server = {
    ...fakeServer('srvA', Promise.resolve([])),
    sections: () =>
      new Promise(resolve => {
        libraries = resolve;
      }),
  };
  const screen = HomeScreen();
  screen.onKey('up'); // no rows yet: focus goes to the bar, on Search
  libraries([{ title: 'Movies' }, { title: 'TV Shows' }]);
  await flush();
  const items = screen.el.all('nav-item');
  const focused = items.filter(n => n.classList.contains('focus'));
  assert.equal(focused.length, 1);
  assert.equal(items.indexOf(focused[0]), 2, 'Search keeps the focus');
});

test('Up on the top bar is left to the app, so the chip can take focus', async () => {
  memory.clear();
  session.userId = 1;
  session.server = fakeServer('srvA', Promise.resolve([hub]), [{ title: 'Movies' }]);
  const screen = HomeScreen();
  await flush();
  screen.onKey('up');
  assert.equal(screen.onKey('up'), false);
});


test('Play on a focused movie tile with music stopped plays the video', async () => {
  memory.clear();
  session.userId = 1;
  session.server = fakeServer('srvA', Promise.resolve([hub]), [{ title: 'Movies' }]);
  const screen = HomeScreen();
  await flush();
  router.init({ appendChild() {}, removeChild() {} });
  assert.equal(screen.onKey('play'), true);
  assert.equal(router.top().name, 'player');
});
