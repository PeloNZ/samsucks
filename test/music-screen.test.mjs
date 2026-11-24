import assert from 'node:assert/strict';
import { test } from 'node:test';

// Fakes for the browser globals the Music screen and its imports touch.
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
  removeAttribute() {}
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
// Covers never finish loading here: the tests look at items and text, not pictures.
globalThis.Image = class {
  decode() {
    return new Promise(() => {});
  }
};
globalThis.localStorage = {
  getItem: () => null,
  setItem() {},
  removeItem() {},
  key: () => null,
  length: 0,
};

const { MusicScreen } = await import('../app/js/screens/music.js');
const { session } = await import('../app/js/session.js');

const flush = () => new Promise(resolve => setImmediate(resolve));
const SECTION = { key: '5', title: 'Music', type: 'artist' };

// Shapes follow the Plex API for albums and artists. Not yet checked against the user's server (ticket 01).
const album = n => ({ ratingKey: 'al' + n, type: 'album', title: 'Album ' + n, parentTitle: 'Artist ' + n, year: 1990 + (n % 30), thumb: '/al/' + n });
const artist = n => ({ ratingKey: 'ar' + n, type: 'artist', title: 'Artist ' + n, thumb: '/ar/' + n });
const ALBUMS = Array.from({ length: 60 }, (_, i) => album(i + 1));
const ARTISTS = Array.from({ length: 40 }, (_, i) => artist(i + 1));

// The server is a fake: this seam tests the screen, not Plex.
function fakeServer() {
  const s = {
    itemCalls: [],
    imageCalls: [],
    image(path, w, h) {
      s.imageCalls.push({ path, w, h });
      return 'img:' + path;
    },
    items(sectionId, start, size, options) {
      s.itemCalls.push({ sectionId, start, size, options });
      const list = options.type === 9 ? ALBUMS : ARTISTS;
      return Promise.resolve({ total: list.length, items: list.slice(start, start + size) });
    },
  };
  return s;
}

async function open(server = fakeServer()) {
  session.userId = 7;
  session.server = Object.assign(server, { id: 'srv' });
  const screen = MusicScreen(SECTION);
  await flush();
  return { screen, server };
}

test('the tabs are Albums and Artists, with Albums first', async () => {
  const { screen } = await open();
  assert.deepEqual(
    screen.el.all('music-tab').map(t => t.textContent),
    ['Albums', 'Artists'],
  );
});

test('the Albums grid asks for albums by title: type 9, sort titleSort, in the section', async () => {
  const { server } = await open();
  assert.equal(server.itemCalls.length, 1);
  assert.equal(server.itemCalls[0].sectionId, '5');
  assert.equal(server.itemCalls[0].start, 0);
  assert.equal(server.itemCalls[0].options.type, 9);
  assert.equal(server.itemCalls[0].options.sort, 'titleSort');
});

test('an album tile reads "Artist · year" under its title', async () => {
  const { screen } = await open();
  assert.equal(screen.el.all('tile-cap')[0].textContent, 'Album 1');
  assert.equal(screen.el.all('tile-sub')[0].textContent, 'Artist 1 · 1991');
});

test('a grid row holds six tiles and covers are requested at exactly 240 by 240', async () => {
  const { screen, server } = await open();
  assert.equal(screen.el.find('grid-row').children.filter(c => c.classList.contains('tile')).length, 6);
  assert.ok(server.imageCalls.length > 0);
  assert.ok(server.imageCalls.every(c => c.w === 240 && c.h === 240));
});

test('a count line shows how many albums the section holds', async () => {
  const { screen } = await open();
  assert.equal(screen.el.find('lib-count').textContent, '60 albums');
});
