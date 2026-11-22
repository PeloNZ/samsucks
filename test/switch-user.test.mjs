import assert from 'node:assert/strict';
import { test } from 'node:test';

// Fakes for the browser globals the user screen and its imports touch.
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
  count() {
    return 1 + this.children.reduce((n, c) => n + c.count(), 0);
  }
}
globalThis.document = {
  createElement: tag => new FakeEl(tag),
  body: new FakeEl('body'),
  documentElement: new FakeEl('html'),
  addEventListener() {},
};
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };

globalThis.window = { close() {}, dispatchEvent() {} };

const router = await import('../app/js/router.js');
const input = await import('../app/js/input.js');
const nav = await import('../app/js/nav.js');

const flush = () => new Promise(resolve => setImmediate(resolve));

const root = new FakeEl('div');
router.init(root);
input.initInput({ document: globalThis.document, raf: cb => setTimeout(cb, 0) });

function stub(name) {
  const el = new FakeEl('div');
  el.classList.add('hidden');
  return { el, name, destroyed: false, destroy() { this.destroyed = true; } };
}

const USERS = [{ id: 12, title: 'Sam', thumb: '', restricted: false, protected: false }];

// The Users screen uses the real connection module here; only plex.tv would answer, so the list
// stays loading. The tests below look at the stack, not the tiles.
test('Back on the user list opened from Settings returns to Settings', async () => {
  const old = stub('old');
  const settings = stub('settings');
  router.reset(old);
  router.push(settings);
  nav.showUsers(() => {}, () => {}, { fromSettings: true });
  assert.equal(router.top().name, 'users');
  input.inject('back');
  assert.equal(router.top(), settings);
  assert.equal(settings.el.classList.contains('hidden'), false);
});

test('done from Settings resets the stack to Home: the old screens are destroyed and Back never shows them', () => {
  const old = stub('old');
  const settings = stub('settings');
  const home = stub('home');
  router.reset(old);
  router.push(settings);
  nav.showUsers(() => router.reset(home), () => {}, { fromSettings: true });
  const users = router.top();
  router.reset(home); // what onDone does
  assert.equal(router.top(), home);
  assert.equal(old.destroyed && settings.destroyed, true);
  assert.equal(users.el.parentNode, null);
  assert.equal(home.el.classList.contains('hidden'), false);
});

test('a protected user asks for the PIN every time the user screen opens from Settings', async () => {
  const { UsersScreen } = await import('../app/js/screens/users.js');
  for (let i = 0; i < 2; i++) {
    const switches = [];
    const connection = {
      listUsers: async () => [{ id: 11, title: 'Chris', thumb: '', restricted: false, protected: true }],
      switchUser: (user, pin) => (switches.push(pin), { cancel() {} }),
      useAccount: () => ({ cancel() {} }),
    };
    const screen = UsersScreen({ connection, onDone() {}, onSignOut() {}, canGoBack: true });
    await flush();
    screen.onKey('enter');
    assert.equal(screen.el.find('pin').classList.contains('open'), true);
    assert.deepEqual(switches, []);
  }
});
