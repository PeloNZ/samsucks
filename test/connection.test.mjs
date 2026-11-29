import assert from 'node:assert/strict';
import { test } from 'node:test';

globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };

const { createConnection } = await import('../app/js/connection.js');
const { session } = await import('../app/js/session.js');

const flush = () => new Promise(resolve => setImmediate(resolve));

// A clock the test moves by hand. Timers fire in order of due time.
function fakeClock() {
  let now = 1000000;
  let nextId = 1;
  const pending = new Map();
  return {
    now: () => now,
    setTimeout(fn, ms) {
      const id = nextId++;
      pending.set(id, { at: now + ms, fn });
      return id;
    },
    clearTimeout(id) {
      pending.delete(id);
    },
    count: () => pending.size,
    async advance(ms) {
      const end = now + ms;
      for (;;) {
        await flush();
        const due = [...pending.entries()].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
        if (!due) break;
        pending.delete(due[0]);
        now = Math.max(now, due[1].at);
        due[1].fn();
      }
      now = end;
      await flush();
    },
  };
}

function memoryStore(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    get: (k, fallback) => (data.has(k) ? data.get(k) : fallback),
    set: (k, v) => (v === undefined ? data.delete(k) : data.set(k, v)),
    data,
  };
}

const resource = (id, name = 'Server ' + id) => ({
  name,
  clientIdentifier: id,
  accessToken: 'tok-' + id,
  provides: 'server',
  connections: [],
});

// plex.tv and the server probe are the system boundary: fake the auth adapter.
function fakeAuth(overrides = {}) {
  const calls = { createPin: 0, checkPin: 0, getUser: 0, getServers: 0, connect: 0 };
  const tokens = [];
  const switches = [];
  const auth = {
    calls,
    approved: true,
    servers: [resource('a')],
    async createPin() {
      calls.createPin++;
      return { id: calls.createPin, code: 'ABCD', expiresIn: 900 };
    },
    async checkPin() {
      calls.checkPin++;
      return auth.approved ? 'plex-token' : null;
    },
    authAppUrl: code => 'https://app.plex.tv/auth#?code=' + code,
    async getUser() {
      calls.getUser++;
      return { title: 'Sam', uuid: 'u1', thumb: 't' };
    },
    async getServers(token) {
      tokens.push(['getServers', token]);
      calls.getServers++;
      return auth.servers;
    },
    async connect(r) {
      calls.connect++;
      return 'http://10.0.0.2:32400/' + r.clientIdentifier;
    },
    // Every call that carries a token, in order: [name, token].
    tokens,
    // Every switch request that reached plex.tv: [id, pin].
    switches,
    users: [
      { id: 11, title: 'Chris', thumb: 't1', restricted: false, protected: true },
      { id: 12, title: 'Sam', thumb: 't2', restricted: false, protected: false },
      { id: 13, title: 'Mia', thumb: 't3', restricted: true, protected: false },
    ],
    async homeUsers(token) {
      tokens.push(['homeUsers', token]);
      return auth.users;
    },
    async switchUser(id, pin, token) {
      tokens.push(['switchUser', token]);
      switches.push([id, pin]);
      return 'user-token-' + id;
    },
    ...overrides,
  };
  return auth;
}

function setup(authOverrides, storeInitial) {
  const auth = fakeAuth(authOverrides);
  const store = memoryStore(storeInitial);
  const clock = fakeClock();
  const connection = createConnection({ auth, store, timers: clock });
  const statuses = [];
  const onStatus = s => statuses.push(s);
  const kinds = () => statuses.map(s => s.kind);
  return { auth, store, clock, connection, statuses, onStatus, kinds };
}

test('an approved PIN gives code, finding-servers, connecting, done', async () => {
  const t = setup();
  t.connection.signIn(t.onStatus);
  await t.clock.advance(0);
  assert.deepEqual(t.statuses[0], { kind: 'code', code: 'ABCD', qrUrl: 'https://app.plex.tv/auth#?code=ABCD' });
  await t.clock.advance(2000);
  assert.deepEqual(t.kinds(), ['code', 'finding-servers', 'connecting', 'done']);
  assert.equal(t.statuses[2].name, 'Server a');
  assert.equal(session.token, 'plex-token');
  assert.equal(session.user.title, 'Sam');
  assert.equal(session.server.uri, 'http://10.0.0.2:32400/a');
  assert.equal(t.store.get('token'), 'plex-token');
  assert.equal(t.store.get('server').id, 'a');
});

test('one server connects without a pick', async () => {
  const t = setup();
  t.connection.signIn(t.onStatus);
  await t.clock.advance(2000);
  assert.equal(t.auth.calls.connect, 1);
  assert.ok(!t.kinds().includes('pick'));
});

test('several servers give a pick, and connectTo then connects the chosen one', async () => {
  const t = setup();
  t.auth.servers = [resource('a'), resource('b', 'Den')];
  t.connection.signIn(t.onStatus);
  await t.clock.advance(2000);
  assert.deepEqual(t.kinds(), ['code', 'finding-servers', 'pick']);
  assert.deepEqual(
    t.statuses[2].servers.map(s => s.clientIdentifier),
    ['a', 'b'],
  );
  assert.equal(t.auth.calls.connect, 0);
  const picked = [];
  t.connection.connectTo('plex-token', t.statuses[2].servers[1], s => picked.push(s));
  await t.clock.advance(0);
  assert.deepEqual(
    picked.map(s => s.kind),
    ['connecting', 'done'],
  );
  assert.equal(picked[0].name, 'Den');
  assert.equal(session.server.id, 'b');
});

test('no servers gives no-servers', async () => {
  const t = setup();
  t.auth.servers = [];
  t.connection.signIn(t.onStatus);
  await t.clock.advance(2000);
  assert.deepEqual(t.kinds(), ['code', 'finding-servers', 'no-servers']);
});

test('a connect error gives failed, and checkPin is not called again', async () => {
  const t = setup({
    async connect() {
      throw new Error('Could not reach Server a');
    },
  });
  t.connection.signIn(t.onStatus);
  await t.clock.advance(2000);
  assert.deepEqual(t.kinds(), ['code', 'finding-servers', 'connecting', 'failed']);
  assert.equal(t.statuses[3].message, 'Could not reach Server a');
  await t.clock.advance(20000);
  assert.equal(t.auth.calls.checkPin, 1);
  assert.equal(t.auth.calls.getUser, 1);
  assert.equal(t.auth.calls.createPin, 1);
  assert.equal(t.clock.count(), 0);
});

test('a failed user lookup gives failed', async () => {
  const t = setup({
    async getUser() {
      throw new Error('HTTP 500');
    },
  });
  t.connection.signIn(t.onStatus);
  await t.clock.advance(2000);
  assert.deepEqual(t.kinds(), ['code', 'failed']);
  assert.equal(t.statuses[1].message, 'HTTP 500');
});

test('cancel() stops polling', async () => {
  const t = setup();
  t.auth.approved = false;
  const flow = t.connection.signIn(t.onStatus);
  await t.clock.advance(4000);
  const polled = t.auth.calls.checkPin;
  assert.equal(polled, 2);
  flow.cancel();
  await t.clock.advance(60000);
  assert.equal(t.auth.calls.checkPin, polled);
  assert.equal(t.clock.count(), 0);
});

test('cancel() during a failing createPin stops the retry timer', async () => {
  let rejectPin;
  const t = setup({
    createPin: () =>
      new Promise((_, reject) => {
        rejectPin = reject;
      }),
  });
  const flow = t.connection.signIn(t.onStatus);
  flow.cancel();
  rejectPin(new Error('offline'));
  await t.clock.advance(0);
  assert.equal(t.clock.count(), 0);
  assert.deepEqual(t.kinds(), []);
});

test('cancel() during the user lookup writes nothing to session or store', async () => {
  let resolveUser;
  const t = setup({
    getUser: () =>
      new Promise(resolve => {
        resolveUser = resolve;
      }),
  });
  session.token = null;
  const flow = t.connection.signIn(t.onStatus);
  await t.clock.advance(2000);
  flow.cancel();
  resolveUser({ title: 'Sam', uuid: 'u1' });
  await t.clock.advance(0);
  assert.equal(session.token, null);
  assert.equal(t.store.get('token'), undefined);
  assert.equal(t.auth.calls.getServers, 0);
});

test('an expired PIN gives a second code', async () => {
  const t = setup();
  t.auth.approved = false;
  t.connection.signIn(t.onStatus);
  await t.clock.advance(900 * 1000);
  const codes = t.statuses.filter(s => s.kind === 'code');
  assert.equal(codes.length, 2);
  assert.equal(t.auth.calls.createPin, 2);
});

test('plex.tv down gives plex-unreachable, then a code once it recovers', async () => {
  let down = true;
  const t = setup();
  const create = t.auth.createPin;
  t.auth.createPin = async () => {
    if (down) throw new Error('offline');
    return create();
  };
  t.connection.signIn(t.onStatus);
  await t.clock.advance(0);
  assert.deepEqual(t.kinds(), ['plex-unreachable']);
  await t.clock.advance(4000);
  assert.deepEqual(t.kinds(), ['plex-unreachable', 'plex-unreachable']);
  down = false;
  await t.clock.advance(4000);
  assert.deepEqual(t.kinds(), ['plex-unreachable', 'plex-unreachable', 'code']);
});

test('reconnect keeps the same server id with a fresh URI', async () => {
  const t = setup();
  t.auth.servers = [resource('a'), resource('b')];
  session.token = 'plex-token';
  session.server = { id: 'b' };
  const server = await t.connection.reconnect();
  assert.equal(server.id, 'b');
  assert.equal(server.uri, 'http://10.0.0.2:32400/b');
  assert.equal(session.server, server);
  assert.equal(t.store.get('server').uri, 'http://10.0.0.2:32400/b');
});

test('reconnect falls back to the first server when the saved id is gone', async () => {
  const t = setup();
  t.auth.servers = [resource('a'), resource('b')];
  session.token = 'plex-token';
  session.server = { id: 'gone' };
  const server = await t.connection.reconnect();
  assert.equal(server.id, 'a');
});

test('reconnect throws when the account has no servers', async () => {
  const t = setup();
  t.auth.servers = [];
  session.token = 'plex-token';
  session.server = { id: 'a' };
  await assert.rejects(t.connection.reconnect(), /No Plex servers/);
});

test('restore loads the account token and leaves the active user and server empty, with no network calls', () => {
  const t = setup(
    {},
    {
      token: 'saved-token',
      user: { title: 'Sam' },
      server: { uri: 'http://nas:32400', token: 'srv', name: 'NAS', id: 'nas' },
    },
  );
  emptySession();
  t.connection.restore();
  assert.equal(session.accountToken, 'saved-token');
  assert.equal(session.token, null);
  assert.equal(session.user, null);
  assert.equal(session.userId, null);
  assert.equal(session.server, null);
  assert.deepEqual(t.auth.calls, { createPin: 0, checkPin: 0, getUser: 0, getServers: 0, connect: 0 });
});

test('restore of the dev LAN shortcut token still fills user and server from the store', () => {
  const t = setup(
    {},
    {
      token: 'lan-dev',
      user: { title: 'LAN (dev)' },
      server: { uri: 'http://nas:32400', token: '', name: 'Plex (LAN dev)', id: 'lan-dev' },
    },
  );
  emptySession();
  t.connection.restore();
  assert.equal(session.token, 'lan-dev');
  assert.equal(session.user.title, 'LAN (dev)');
  assert.equal(session.server.uri, 'http://nas:32400');
});

test('restore leaves session empty when the store is empty', () => {
  const t = setup();
  session.token = 'stale';
  session.accountToken = 'stale';
  t.connection.restore();
  assert.equal(session.token, null);
  assert.equal(session.accountToken, null);
  assert.equal(session.server, null);
});

test('chooseServer takes the token as a parameter', async () => {
  const t = setup();
  const seen = [];
  t.auth.getServers = async token => {
    seen.push(token);
    return [resource('a')];
  };
  t.connection.chooseServer('other-token', t.onStatus);
  await t.clock.advance(0);
  assert.deepEqual(seen, ['other-token']);
  assert.deepEqual(t.kinds(), ['finding-servers', 'connecting', 'done']);
});

// --- Home users ----------------------------------------------------------

// The session is a shared singleton: start each Home test from an empty one.
function emptySession() {
  Object.assign(session, { token: null, accountToken: null, user: null, userId: null, restricted: false, protected: false, server: null });
}

test('listUsers returns the Home users with their protected and restricted flags, using the account token', async () => {
  emptySession();
  const t = setup();
  session.accountToken = 'acct';
  const users = await t.connection.listUsers();
  assert.deepEqual(
    users.map(u => [u.title, u.protected, u.restricted]),
    [
      ['Chris', true, false],
      ['Sam', false, false],
      ['Mia', false, true],
    ],
  );
  assert.deepEqual(t.auth.tokens, [['homeUsers', 'acct']]);
});

test('an account with no Plex Home acts as the account: listUsers gives null and useAccount connects with the account token', async () => {
  emptySession();
  const t = setup();
  t.auth.users = [];
  session.accountToken = 'acct';
  assert.equal(await t.connection.listUsers(), null);
  t.connection.useAccount(t.onStatus);
  await t.clock.advance(0);
  assert.deepEqual(t.kinds(), ['finding-servers', 'connecting', 'done']);
  assert.equal(session.token, 'acct');
  assert.equal(session.server.id, 'a');
  assert.deepEqual(
    t.auth.tokens.filter(([name]) => name === 'getServers'),
    [['getServers', 'acct']],
  );
});

test('an unprotected user switches without a PIN: switching, finding-servers, connecting, done', async () => {
  emptySession();
  const t = setup({}, { token: 'acct', server: { uri: 'old', token: 'old', name: 'Old', id: 'old' } });
  session.accountToken = 'acct';
  t.connection.switchUser(t.auth.users[1], undefined, t.onStatus);
  await t.clock.advance(0);
  assert.deepEqual(t.kinds(), ['switching', 'finding-servers', 'connecting', 'done']);
  assert.equal(t.statuses[0].name, 'Sam');
  assert.equal(session.token, 'user-token-12');
  assert.equal(session.userId, 12);
  assert.equal(session.user.title, 'Sam');
  assert.equal(session.restricted, false);
  assert.equal(session.protected, false);
  assert.equal(session.server.id, 'a');
  assert.equal(session.server.uri, 'http://10.0.0.2:32400/a');
});

test('a protected user without a PIN gives pin-needed and sends no switch request', async () => {
  emptySession();
  const t = setup();
  session.accountToken = 'acct';
  t.connection.switchUser(t.auth.users[0], undefined, t.onStatus);
  await t.clock.advance(0);
  assert.deepEqual(t.kinds(), ['pin-needed']);
  assert.deepEqual(t.auth.switches, []);
  assert.equal(session.token, null);
});

test('the right PIN reaches done and the switch request carried the PIN', async () => {
  emptySession();
  const t = setup();
  session.accountToken = 'acct';
  t.connection.switchUser(t.auth.users[0], '1234', t.onStatus);
  await t.clock.advance(0);
  assert.deepEqual(t.kinds(), ['switching', 'finding-servers', 'connecting', 'done']);
  assert.deepEqual(t.auth.switches, [[11, '1234']]);
  assert.equal(session.token, 'user-token-11');
  assert.equal(session.protected, true);
});

test('a wrong PIN (401) gives wrong-pin and writes nothing; a retry with the right PIN reaches done', async () => {
  emptySession();
  const saved = { uri: 'old', token: 'old', name: 'Old', id: 'old' };
  const t = setup(
    {
      async switchUser(id, pin) {
        t.auth.switches.push([id, pin]);
        if (pin !== '1234') throw Object.assign(new Error('HTTP 401 from /api/home/users/11/switch'), { status: 401 });
        return 'user-token-' + id;
      },
    },
    { token: 'acct', server: saved },
  );
  session.accountToken = 'acct';
  session.token = 'user-token-before';
  t.connection.switchUser(t.auth.users[0], '0000', t.onStatus);
  await t.clock.advance(0);
  assert.deepEqual(t.kinds(), ['switching', 'wrong-pin']);
  assert.equal(session.token, 'user-token-before');
  assert.equal(session.userId, null);
  assert.equal(session.accountToken, 'acct');
  assert.deepEqual([...t.store.data.keys()].sort(), ['server', 'token']);
  assert.deepEqual(t.store.get('server'), saved);
  t.statuses.length = 0;
  t.connection.switchUser(t.auth.users[0], '1234', t.onStatus);
  await t.clock.advance(0);
  assert.equal(t.kinds().at(-1), 'done');
  assert.equal(session.token, 'user-token-11');
  assert.deepEqual(t.auth.switches, [
    [11, '0000'],
    [11, '1234'],
  ]);
});

test('a 401 on a switch that sent no PIN is a failure, not wrong-pin', async () => {
  emptySession();
  const t = setup({
    async switchUser() {
      throw Object.assign(new Error('HTTP 401 from /api/home/users/12/switch'), { status: 401 });
    },
  });
  session.accountToken = 'acct';
  t.connection.switchUser(t.auth.users[1], undefined, t.onStatus);
  await t.clock.advance(0);
  assert.deepEqual(t.kinds(), ['switching', 'failed']);
});

test('a 401 on a switch that sent no PIN means the account token is revoked: failed with route login', async () => {
  emptySession();
  const t = setup({
    async switchUser() {
      throw httpError(401);
    },
  });
  session.accountToken = 'acct';
  t.connection.switchUser(t.auth.users[1], undefined, t.onStatus);
  await t.clock.advance(0);
  assert.deepEqual(t.kinds(), ['switching', 'failed']);
  assert.equal(t.statuses[1].route, 'login');
});

test('a switch writes no user token, user or server record to the store; it writes the machine id', async () => {
  emptySession();
  const saved = { uri: 'old', token: 'old', name: 'Old', id: 'old' };
  const t = setup({}, { token: 'acct', server: saved });
  session.accountToken = 'acct';
  t.connection.switchUser(t.auth.users[2], undefined, t.onStatus);
  await t.clock.advance(0);
  assert.equal(t.kinds().at(-1), 'done');
  assert.equal(session.restricted, true);
  assert.deepEqual([...t.store.data.keys()].sort(), ['server', 'serverId', 'token']);
  assert.equal(t.store.get('token'), 'acct');
  assert.deepEqual(t.store.get('server'), saved);
});

test('after a switch, only listUsers and switchUser carry the account token', async () => {
  emptySession();
  const t = setup();
  session.accountToken = 'acct';
  await t.connection.listUsers();
  t.connection.switchUser(t.auth.users[1], undefined, t.onStatus);
  await t.clock.advance(0);
  await t.connection.reconnect();
  assert.deepEqual(t.auth.tokens, [
    ['homeUsers', 'acct'],
    ['switchUser', 'acct'],
    ['getServers', 'user-token-12'],
    ['getServers', 'user-token-12'],
  ]);
});

test('after a switch the server holds the resource access token from the user lookup, not a plex.tv token', async () => {
  emptySession();
  const t = setup();
  session.accountToken = 'acct';
  t.connection.switchUser(t.auth.users[1], undefined, t.onStatus);
  await t.clock.advance(0);
  assert.equal(session.server.token, 'tok-a');
  assert.notEqual(session.server.token, 'acct');
  assert.notEqual(session.server.token, session.token);
});

test('cancel() while plex.tv switches writes nothing and looks up no servers', async () => {
  emptySession();
  let resolveSwitch;
  const t = setup({
    switchUser: () =>
      new Promise(resolve => {
        resolveSwitch = resolve;
      }),
  });
  session.accountToken = 'acct';
  const flow = t.connection.switchUser(t.auth.users[1], undefined, t.onStatus);
  await t.clock.advance(0);
  flow.cancel();
  resolveSwitch('user-token-12');
  await t.clock.advance(0);
  assert.deepEqual(t.kinds(), ['switching']);
  assert.equal(session.token, null);
  assert.equal(session.server, null);
  assert.equal(t.auth.calls.getServers, 0);
});

test('cancel() while the server connects writes nothing to session or store', async () => {
  emptySession();
  let resolveConnect;
  const t = setup({
    connect: () =>
      new Promise(resolve => {
        resolveConnect = resolve;
      }),
  });
  session.accountToken = 'acct';
  const flow = t.connection.switchUser(t.auth.users[1], undefined, t.onStatus);
  await t.clock.advance(0);
  assert.deepEqual(t.kinds(), ['switching', 'finding-servers', 'connecting']);
  flow.cancel();
  resolveConnect('http://10.0.0.2:32400/a');
  await t.clock.advance(0);
  assert.equal(session.token, null);
  assert.equal(session.user, null);
  assert.equal(session.server, null);
  assert.equal(t.store.get('server'), undefined);
});

test('a plex.tv rate limit (429) on the switch gives a retry message and signs nobody out', async () => {
  emptySession();
  const t = setup({
    async switchUser() {
      throw Object.assign(new Error('HTTP 429 from /api/home/users/12/switch'), { status: 429 });
    },
  });
  session.accountToken = 'acct';
  session.token = 'user-token-before';
  t.connection.switchUser(t.auth.users[1], undefined, t.onStatus);
  await t.clock.advance(0);
  assert.deepEqual(t.kinds(), ['switching', 'failed']);
  assert.match(t.statuses[1].message, /busy/i);
  assert.equal(session.accountToken, 'acct');
  assert.equal(session.token, 'user-token-before');
});

test('several servers after a switch give a pick; its choose() then acts as the user and stores no server', async () => {
  emptySession();
  const t = setup();
  t.auth.servers = [resource('a'), resource('b', 'Den')];
  session.accountToken = 'acct';
  t.connection.switchUser(t.auth.users[1], undefined, t.onStatus);
  await t.clock.advance(0);
  assert.deepEqual(t.kinds(), ['switching', 'finding-servers', 'pick']);
  const picked = [];
  t.statuses[2].choose(t.statuses[2].servers[1], s => picked.push(s.kind));
  await t.clock.advance(0);
  assert.deepEqual(picked, ['connecting', 'done']);
  assert.equal(session.token, 'user-token-12');
  assert.equal(session.userId, 12);
  assert.equal(session.server.id, 'b');
  assert.equal(t.store.get('server'), undefined);
});

test('a fresh sign-in keeps the Sign-in code token as the account token', async () => {
  emptySession();
  const t = setup();
  t.connection.signIn(t.onStatus);
  await t.clock.advance(2000);
  assert.equal(session.accountToken, 'plex-token');
  assert.equal(session.token, 'plex-token');
});

test('signOut clears the account token and the active user', async () => {
  const { signOut } = await import('../app/js/session.js');
  Object.assign(session, { token: 'u', accountToken: 'acct', user: { title: 'Sam' }, userId: 12, restricted: true, protected: true });
  signOut();
  assert.equal(session.accountToken, null);
  assert.equal(session.token, null);
  assert.equal(session.userId, null);
  assert.equal(session.restricted, false);
  assert.equal(session.protected, false);
});

test('with a Home user active, reconnect, chooseServer and connectTo store no server record', async () => {
  emptySession();
  const t = setup();
  t.auth.servers = [resource('a'), resource('b')];
  session.accountToken = 'acct';
  t.connection.switchUser(t.auth.users[1], undefined, t.onStatus);
  await t.clock.advance(0);
  t.statuses.at(-1).choose(t.auth.servers[0], () => {});
  await t.clock.advance(0);
  assert.equal(session.userId, 12);
  await t.connection.reconnect();
  t.connection.chooseServer(session.token, () => {});
  t.connection.connectTo(session.token, t.auth.servers[1], () => {});
  await t.clock.advance(0);
  assert.equal(t.store.get('server'), undefined);
});

test('listUsers on an account with no Plex Home stores the noHome flag', async () => {
  emptySession();
  const t = setup();
  t.auth.users = [];
  session.accountToken = 'acct';
  assert.equal(await t.connection.listUsers(), null);
  assert.equal(t.store.get('noHome'), true);
});

test('restore with the noHome flag fills the token, user and server from the store', () => {
  const t = setup(
    {},
    {
      token: 'saved-token',
      noHome: true,
      user: { title: 'Sam' },
      server: { uri: 'http://nas:32400', token: 'srv', name: 'NAS', id: 'nas' },
    },
  );
  emptySession();
  t.connection.restore();
  assert.equal(session.accountToken, 'saved-token');
  assert.equal(session.token, 'saved-token');
  assert.equal(session.user.title, 'Sam');
  assert.equal(session.server.id, 'nas');
  assert.equal(session.userId, null);
  assert.deepEqual(t.auth.calls, { createPin: 0, checkPin: 0, getUser: 0, getServers: 0, connect: 0 });
});

test('listUsers for a Home account clears the noHome flag and removes the old user and server records', async () => {
  emptySession();
  const t = setup({}, { noHome: true, user: { title: 'Sam' }, server: { uri: 'http://nas:32400', token: 'acct', name: 'NAS', id: 'nas' } });
  session.accountToken = 'acct';
  assert.equal((await t.connection.listUsers()).length, 3);
  assert.equal(t.store.get('noHome'), undefined);
  assert.equal(t.store.get('user'), undefined);
  assert.equal(t.store.get('server'), undefined);
});

test('a plex.tv rate limit (429) on listUsers rejects and changes neither the flag nor the records', async () => {
  emptySession();
  const saved = { uri: 'http://nas:32400', token: 'acct', name: 'NAS', id: 'nas' };
  const t = setup(
    {
      async homeUsers() {
        throw Object.assign(new Error('Too Many Requests'), { status: 429 });
      },
    },
    { noHome: true, user: { title: 'Sam' }, server: saved },
  );
  session.accountToken = 'acct';
  await assert.rejects(t.connection.listUsers(), e => e.status === 429);
  assert.equal(t.store.get('noHome'), true);
  assert.deepEqual(t.store.get('server'), saved);
  assert.equal(t.store.get('user').title, 'Sam');
  assert.equal(session.accountToken, 'acct');
});

test('useAccount sets the signed-in user from the store', async () => {
  emptySession();
  const t = setup({}, { user: { title: 'Sam', uuid: 'u1' } });
  t.auth.users = [];
  session.accountToken = 'acct';
  t.connection.useAccount(t.onStatus);
  await t.clock.advance(0);
  assert.equal(session.user.title, 'Sam');
});

test('useAccount clears the previous Home user: a Home that vanished leaves no stale user id, restriction or PIN flag', async () => {
  emptySession();
  const t = setup({}, { user: { title: 'Sam' } });
  t.auth.users = [];
  session.accountToken = 'acct';
  Object.assign(session, { userId: 13, restricted: true, protected: true });
  t.connection.useAccount(t.onStatus);
  await t.clock.advance(0);
  assert.deepEqual([session.userId, session.restricted, session.protected], [null, false, false]);
});

test('signOut clears the noHome flag', async t => {
  const { signOut } = await import('../app/js/session.js');
  const store = await import('../app/js/util/store.js');
  const storage = new Map([['ss.noHome', 'true']]);
  const before = globalThis.localStorage;
  t.after(() => {
    globalThis.localStorage = before;
  });
  globalThis.localStorage = {
    getItem: k => (storage.has(k) ? storage.get(k) : null),
    setItem: (k, v) => storage.set(k, String(v)),
    removeItem: k => storage.delete(k),
  };
  signOut();
  assert.equal(store.get('noHome'), undefined);
});

test('a remembered machine id connects after a switch with no pick', async () => {
  emptySession();
  const t = setup(undefined, { serverId: 'b' });
  t.auth.servers = [resource('a'), resource('b', 'Den')];
  session.accountToken = 'acct';
  t.connection.switchUser(t.auth.users[1], undefined, t.onStatus);
  await t.clock.advance(0);
  assert.deepEqual(t.kinds(), ['switching', 'finding-servers', 'connecting', 'done']);
  assert.equal(session.server.id, 'b');
});

test('a successful connection stores the machine id, also for a Home user', async () => {
  emptySession();
  const t = setup();
  t.auth.servers = [resource('a'), resource('b', 'Den')];
  session.accountToken = 'acct';
  t.connection.switchUser(t.auth.users[1], undefined, t.onStatus);
  await t.clock.advance(0);
  assert.equal(t.store.get('serverId'), undefined);
  t.statuses.at(-1).choose(t.auth.servers[1], () => {});
  await t.clock.advance(0);
  assert.equal(t.store.get('serverId'), 'b');
});

test('a remembered id that the user cannot reach gives pick when there are several servers, and connects the only server otherwise', async () => {
  emptySession();
  const t = setup(undefined, { serverId: 'gone' });
  t.auth.servers = [resource('a'), resource('b')];
  session.accountToken = 'acct';
  t.connection.switchUser(t.auth.users[1], undefined, t.onStatus);
  await t.clock.advance(0);
  assert.equal(t.kinds().at(-1), 'pick');
  const one = setup(undefined, { serverId: 'gone' });
  one.connection.switchUser(one.auth.users[1], undefined, one.onStatus);
  await one.clock.advance(0);
  assert.equal(one.kinds().at(-1), 'done');
  assert.equal(session.server.id, 'a');
});

test('signOut removes the remembered machine id', async () => {
  const { signOut } = await import('../app/js/session.js');
  const calls = [];
  globalThis.localStorage = {
    getItem: () => null,
    setItem: () => {},
    removeItem: k => calls.push(k),
  };
  try {
    signOut();
  } finally {
    globalThis.localStorage = undefined;
  }
  assert.ok(calls.includes('ss.serverId'));
});

// 401 routing. A failed plex.tv call carries `route` when the failed token says where the viewer goes:
// 'login' (account token rejected: sign out), 'users' (user token rejected: pick a user again).
const httpError = status => Object.assign(new Error('HTTP ' + status), { status });

test('a 401 from plex.tv for the account token on listUsers routes to login', async () => {
  emptySession();
  const t = setup({
    async homeUsers() {
      throw httpError(401);
    },
  });
  session.accountToken = 'acct';
  await assert.rejects(t.connection.listUsers(), e => e.route === 'login');
});

test('a 429 or a 5xx from plex.tv on listUsers has no route', async () => {
  for (const status of [429, 503]) {
    emptySession();
    const t = setup({
      async homeUsers() {
        throw httpError(status);
      },
    });
    session.accountToken = 'acct';
    await assert.rejects(t.connection.listUsers(), e => e.status === status && e.route === undefined);
  }
});

test('a 401 or 403 from plex.tv for the user token on the server lookup gives failed with route users', async () => {
  for (const status of [401, 403]) {
    emptySession();
    const t = setup({
      async getServers() {
        throw httpError(status);
      },
    });
    session.accountToken = 'acct';
    t.connection.switchUser(t.auth.users[1], undefined, t.onStatus);
    await t.clock.advance(0);
    assert.deepEqual(t.kinds(), ['switching', 'finding-servers', 'failed']);
    assert.equal(t.statuses[2].route, 'users');
  }
});

test('a 401 from plex.tv for the account token on the server lookup gives failed with route login (useAccount and sign-in)', async () => {
  emptySession();
  const t = setup({
    async getServers() {
      throw httpError(401);
    },
  });
  session.accountToken = 'acct';
  t.connection.useAccount(t.onStatus);
  await t.clock.advance(0);
  assert.equal(t.statuses.at(-1).kind, 'failed');
  assert.equal(t.statuses.at(-1).route, 'login');

  const s = setup({
    async getServers() {
      throw httpError(401);
    },
  });
  s.connection.signIn(s.onStatus);
  await s.clock.advance(2000);
  assert.equal(s.statuses.at(-1).kind, 'failed');
  assert.equal(s.statuses.at(-1).route, 'login');
});

test('a 401 on the switch route is a wrong PIN, not a token 401: wrong-pin, nobody signed out', async () => {
  emptySession();
  const t = setup({
    async switchUser() {
      throw httpError(401);
    },
  });
  session.accountToken = 'acct';
  t.connection.switchUser(t.auth.users[1], '1234', t.onStatus);
  await t.clock.advance(0);
  assert.deepEqual(t.kinds(), ['switching', 'wrong-pin']);
  assert.equal(t.statuses[1].route, undefined);
  assert.equal(session.accountToken, 'acct');
});

test('reconnect routes a plex.tv 401 by the token it used: users for a Home user, login with no Home', async () => {
  emptySession();
  const t = setup({
    async getServers() {
      throw httpError(401);
    },
  });
  session.accountToken = 'acct';
  session.token = 'user-token';
  session.userId = 12;
  await assert.rejects(t.connection.reconnect(), e => e.route === 'users');
  session.userId = null;
  session.token = 'acct';
  await assert.rejects(t.connection.reconnect(), e => e.route === 'login');
});

// A stored music queue belongs to the user who played it (`userId`). The music session reads the active user and
// server from the session, as app.js wires it.
async function musicWithStoredQueue(userId = 9) {
  const { initMusic, music } = await import('../app/js/music/session.js');
  const musicStore = memoryStore({ musicQueue: { queueId: 77, itemId: 1001, userId, serverId: 'a', title: 'T', artist: 'A' } });
  const doc = { hidden: false, addEventListener() {} };
  initMusic({
    getServer: () => session.server,
    getUserId: () => session.userId,
    store: musicStore,
    createAudio: () => ({ open() {}, stop() {} }),
    doc,
  });
  return { musicStore, music };
}

test('a Home user switch to another user ignores and clears the stored music queue', async () => {
  emptySession();
  const { musicStore, music } = await musicWithStoredQueue(9);
  const t = setup({}, { token: 'acct' });
  session.accountToken = 'acct';
  t.connection.switchUser(t.auth.users[1], undefined, t.onStatus);
  await t.clock.advance(0);
  assert.equal(t.kinds().at(-1), 'done');
  assert.equal(music.resumable(), null);
  assert.equal(musicStore.get('musicQueue'), undefined);
});

test('picking the user who stored the music queue keeps it to resume', async () => {
  emptySession();
  const t = setup({}, { token: 'acct' });
  const { musicStore, music } = await musicWithStoredQueue(t.auth.users[1].id);
  session.accountToken = 'acct';
  t.connection.switchUser(t.auth.users[1], undefined, t.onStatus);
  await t.clock.advance(0);
  assert.equal(t.kinds().at(-1), 'done');
  assert.equal(musicStore.get('musicQueue').queueId, 77);
  assert.deepEqual(music.resumable(), { title: 'T', grandparentTitle: 'A' });
});

test('a switch that needs a PIN leaves the stored music queue', async () => {
  emptySession();
  const { musicStore } = await musicWithStoredQueue();
  const t = setup({}, { token: 'acct' });
  session.accountToken = 'acct';
  t.connection.switchUser({ ...t.auth.users[1], protected: true }, undefined, t.onStatus);
  await t.clock.advance(0);
  assert.equal(musicStore.get('musicQueue').queueId, 77);
});

test('signOut removes the stored music queue', async () => {
  const { signOut } = await import('../app/js/session.js');
  const { musicStore } = await musicWithStoredQueue();
  signOut();
  assert.equal(musicStore.get('musicQueue'), undefined);
});

const LAN_SERVER = { uri: 'http://192.168.0.63:32400', token: '', name: 'Plex (LAN dev)', id: 'lan-dev' };

test('confirmServerId replaces the dev LAN placeholder id with the server machine id, in memory and in the store', () => {
  emptySession();
  const t = setup({}, { token: 'lan-dev', user: { title: 'LAN (dev)' }, server: LAN_SERVER });
  t.connection.restore();
  t.connection.confirmServerId('abc123');
  assert.equal(session.server.id, 'abc123');
  assert.equal(t.store.get('server').id, 'abc123');
  assert.equal(t.store.get('server').uri, LAN_SERVER.uri);
});

test('confirmServerId with the id the server already has writes nothing', () => {
  emptySession();
  const saved = { ...LAN_SERVER, id: 'abc123' };
  const t = setup({}, { token: 'lan-dev', server: saved });
  t.connection.restore();
  t.connection.confirmServerId('abc123');
  assert.equal(t.store.get('server'), saved);
});
