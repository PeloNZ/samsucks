import assert from 'node:assert/strict';
import { mock, test } from 'node:test';

// Fakes for the browser globals the login screen and its imports touch.
class FakeEl {
  constructor(tag) {
    this.tag = tag;
    this.className = '';
    this.children = [];
    this.textContent = '';
    this.style = {};
    this.classList = { add() {}, remove() {}, toggle() {}, contains: () => false };
  }
  appendChild(c) {
    this.children.push(c);
    c.parentNode = this;
    return c;
  }
  insertBefore(c) {
    return this.appendChild(c);
  }
  getContext(kind) {
    if (kind !== '2d') return null;
    return { createImageData: () => ({ data: { set() {} } }), putImageData() {} };
  }
  find(cls) {
    if (this.className.split(' ').includes(cls)) return this;
    for (const c of this.children) {
      const hit = c.find(cls);
      if (hit) return hit;
    }
    return null;
  }
}
const storage = new Map();
globalThis.localStorage = {
  getItem: k => (storage.has(k) ? storage.get(k) : null),
  setItem: (k, v) => storage.set(k, String(v)),
  removeItem: k => storage.delete(k),
};
globalThis.document = {
  createElement: tag => new FakeEl(tag),
  body: new FakeEl('body'),
  documentElement: new FakeEl('html'),
  addEventListener() {},
};

// plex.tv and the Plex server are the system boundary: fake fetch.
const calls = [];
let pinCount = 0;
globalThis.fetch = async (url, opts = {}) => {
  const path = url.split('?')[0];
  calls.push((opts.method || 'GET') + ' ' + path);
  const json = body => ({ ok: true, status: 200, text: async () => JSON.stringify(body) });
  if (path.endsWith('/pins')) return json({ id: ++pinCount, code: 'ABCD', expiresIn: 900 });
  if (path.includes('/pins/')) return json({ authToken: 'tok' });
  if (path.endsWith('/user')) return json({ title: 'Sam', uuid: 'u1' });
  if (path.endsWith('/resources')) {
    return json([
      {
        name: 'Home',
        provides: 'server',
        accessToken: 'srv',
        clientIdentifier: 'srv1',
        connections: [{ local: true, relay: false, address: '10.0.0.2', port: 32400, uri: 'https://10-0-0-2.plex.direct:32400' }],
      },
    ]);
  }
  // Every server probe fails, so connect() throws.
  return { ok: false, status: 503, text: async () => '' };
};

const { initClient } = await import('../app/js/plex/client.js');
const { LoginScreen } = await import('../app/js/screens/login.js');
initClient({ store: { get: (_key, fallback) => fallback, set() {} }, device: { platform: 'Web', model: 'Browser', name: 'SamSUCKS' } });

const flush = () => new Promise(resolve => setImmediate(resolve));
const count = prefix => calls.filter(c => c.startsWith(prefix)).length;

test('a failed server connect after the PIN is approved does not sign in again', async () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  const screen = LoginScreen({ onDone() {} });
  await flush();
  for (let i = 0; i < 4; i++) {
    mock.timers.tick(2000);
    await flush();
  }
  assert.equal(count('GET https://plex.tv/api/v2/user'), 1);
  screen.destroy();
  mock.timers.reset();
});

test('a failed server connect shows an error, and OK starts a new sign-in', async () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  const screen = LoginScreen({ onDone() {} });
  await flush();
  mock.timers.tick(2000);
  await flush();
  const status = screen.el.find('login-status');
  assert.match(status.textContent, /Could not reach Home/);
  assert.match(status.textContent, /retry/i);
  const pinsBefore = count('POST https://plex.tv/api/v2/pins');
  assert.equal(screen.onKey('enter'), true);
  await flush();
  assert.equal(count('POST https://plex.tv/api/v2/pins'), pinsBefore + 1);
  screen.destroy();
  mock.timers.reset();
});
