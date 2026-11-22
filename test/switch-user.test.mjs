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
// The first tests use the real connection module. No test may reach a network.
globalThis.fetch = () => Promise.reject(new Error('no network in tests'));
globalThis.XMLHttpRequest = class {
  constructor() {
    throw new Error('no network in tests');
  }
};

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
  return {
    el,
    name,
    destroyed: false,
    destroy() {
      this.destroyed = true;
    },
  };
}

const USERS = [{ id: 12, title: 'Sam', thumb: '', restricted: false, protected: false }];

// The Users screen uses the real connection module here; only plex.tv would answer, so the list
// stays loading. The tests below look at the stack, not the tiles.
test('Back on the user list opened from Settings returns to Settings', async () => {
  const old = stub('old');
  const settings = stub('settings');
  router.reset(old);
  router.push(settings);
  nav.showUsers(
    () => {},
    () => {},
    { fromSettings: true },
  );
  assert.equal(router.top().name, 'users');
  input.inject('back');
  assert.equal(router.top(), settings);
  assert.equal(settings.el.classList.contains('hidden'), false);
});

test('done from Settings resets the stack to Home: Back from Home shows no earlier screen', async () => {
  const { UsersScreen } = await import('../app/js/screens/users.js');
  const old = stub('old');
  const settings = stub('settings');
  const home = stub('home');
  const switches = [];
  const connection = {
    listUsers: async () => [{ id: 12, title: 'Sam', thumb: '', restricted: false, protected: false }],
    switchUser: (user, pin, onStatus) => {
      switches.push(onStatus);
      return { cancel() {} };
    },
    useAccount: () => ({ cancel() {} }),
  };
  router.reset(old);
  router.push(settings);
  const users = UsersScreen({ connection, onDone: () => router.reset(home), onSignOut() {}, canGoBack: true });
  router.push(users);
  await flush();
  input.inject('enter');
  switches[0]({ kind: 'done' });
  assert.equal(router.top(), home);
  assert.equal(old.destroyed && settings.destroyed, true);
  assert.equal(users.el.parentNode, null);
  assert.equal(home.el.classList.contains('hidden'), false);
  // Back on the only screen exits the app (window.close here). It must not reveal an older screen.
  input.inject('back');
  assert.equal(router.top(), home);
  assert.equal(old.el.classList.contains('hidden') && settings.el.classList.contains('hidden'), true);
});

test('a protected user asks for the PIN every time the user screen opens from Settings', async () => {
  const { UsersScreen } = await import('../app/js/screens/users.js');
  for (let i = 0; i < 2; i++) {
    const switches = [];
    const connection = {
      listUsers: async () => [{ id: 11, title: 'Chris', thumb: '', restricted: false, protected: true }],
      switchUser: (user, pin) => {
        switches.push(pin);
        return { cancel() {} };
      },
      useAccount: () => ({ cancel() {} }),
    };
    const screen = UsersScreen({ connection, onDone() {}, onSignOut() {}, canGoBack: true });
    await flush();
    screen.onKey('enter');
    assert.equal(screen.el.find('pin').classList.contains('open'), true);
    assert.deepEqual(switches, []);
  }
});

// --- the Settings screen ---

const { SettingsScreen } = await import('../app/js/screens/settings.js');
const { session } = await import('../app/js/session.js');

function openSettings(sessionFields) {
  Object.assign(session, { token: 't', accountToken: 'a', server: null, ...sessionFields });
  const events = [];
  globalThis.window.dispatchEvent = e => events.push(e.type);
  return { screen: SettingsScreen(), events };
}
const labels = screen => screen.el.all('setting-label').map(e => e.textContent);

test('a Home user shows in a chip with an avatar letter, the name, "Watching now" and a "Restricted" tag', () => {
  const { screen } = openSettings({ user: { title: 'Mia' }, userId: 13, restricted: true, protected: false });
  const chip = screen.el.find('who-chip');
  assert.equal(chip.find('who-letter').textContent, 'M');
  assert.equal(chip.find('who-name').textContent, 'Mia');
  assert.equal(chip.find('who-sub').textContent, 'Watching now · Restricted');
});

test('an unrestricted Home user has no "Restricted" in the chip', () => {
  const { screen } = openSettings({ user: { title: 'Sam' }, userId: 12, restricted: false, protected: false });
  assert.equal(screen.el.find('who-chip').find('who-sub').textContent, 'Watching now');
});

test('the chip is not a row: arrows never focus it', () => {
  const { screen } = openSettings({ user: { title: 'Mia' }, userId: 13, restricted: true, protected: false });
  assert.equal(screen.el.find('who-chip').classList.contains('setting'), false);
  for (let i = 0; i < 6; i++) screen.onKey('down');
  assert.equal(screen.el.find('who-chip').classList.contains('focus'), false);
});

test('"Switch user" is the first row and has focus; Enter asks the app to open the user screen', () => {
  const { screen, events } = openSettings({ user: { title: 'Mia' }, userId: 13, restricted: true, protected: false });
  assert.equal(labels(screen)[0], 'Switch user');
  assert.equal(screen.el.all('setting')[0].classList.contains('focus'), true);
  screen.onKey('enter');
  assert.deepEqual(events, ['samsucks:switch-user']);
});

test('an account with no Home users has no "Switch user" row and no chip tag; the chip shows the account name', () => {
  const { screen } = openSettings({ user: { title: 'Chris' }, userId: null, restricted: false, protected: false });
  assert.equal(labels(screen).includes('Switch user'), false);
  assert.equal(labels(screen)[0], 'Server');
  assert.equal(screen.el.find('who-chip').find('who-name').textContent, 'Chris');
  assert.equal(screen.el.find('who-chip').find('who-sub').textContent, 'Watching now');
});
