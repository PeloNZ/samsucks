import assert from 'node:assert/strict';
import { test } from 'node:test';

const { createLaunch } = await import('../app/js/launch.js');

const flush = () => new Promise(resolve => setImmediate(resolve));

// The router, plex.tv and the server are the system boundary: fake them.
function setup({ session = {}, listUsers = async () => null, serverGet = async () => ({}), reconnect = async () => {} } = {}) {
  const log = [];
  const sess = { token: null, accountToken: null, server: null, ...session };
  if (sess.server === true) sess.server = { get: serverGet };
  const connection = {
    listUsers: async () => {
      log.push('listUsers');
      return listUsers();
    },
    reconnect: async () => {
      log.push('reconnect');
      return reconnect();
    },
    confirmServerId: id => log.push('confirmServerId ' + id),
  };
  const go = { home: () => log.push('home'), users: () => log.push('users'), login: () => log.push('login') };
  const launch = createLaunch({ session: sess, connection, signOut: () => log.push('signOut'), go });
  return { launch, log };
}

const noHomeSession = { token: 'acct', accountToken: 'acct', server: true };

test('a no-Home account opens Home from cache with plex.tv down', async () => {
  const t = setup({
    session: noHomeSession,
    listUsers: async () => {
      throw new Error('plex.tv is down');
    },
  });
  t.launch.start();
  await flush();
  assert.deepEqual(t.log, ['home', 'listUsers']);
});

test('a plex.tv rate limit (429) in the background check keeps Home and does not sign out', async () => {
  const t = setup({
    session: noHomeSession,
    listUsers: async () => {
      throw Object.assign(new Error('busy'), { status: 429 });
    },
  });
  t.launch.start();
  await flush();
  assert.deepEqual(t.log, ['home', 'listUsers']);
});

test('a Home that appears later opens the user screen', async () => {
  const t = setup({ session: noHomeSession, listUsers: async () => [{ id: 1 }] });
  t.launch.start();
  await flush();
  assert.deepEqual(t.log, ['home', 'listUsers', 'users']);
});

test('the dev LAN shortcut makes no Home check', async () => {
  const t = setup({ session: { token: 'lan-dev', accountToken: 'lan-dev', server: true } });
  t.launch.start();
  await flush();
  assert.deepEqual(t.log, ['home']);
});

const unauthorized = () => {
  throw Object.assign(new Error('unauthorized'), { status: 401 });
};
const routeError = route => () => {
  throw Object.assign(new Error('rejected'), { status: 401, route });
};

test('a 401 from the saved server calls reconnect, then Home reopens; nobody is signed out', async () => {
  const t = setup({ session: noHomeSession, serverGet: unauthorized });
  t.launch.start();
  await flush();
  assert.deepEqual(t.log, ['home', 'reconnect', 'home', 'listUsers']);
});

test('a 401 from the saved server, then a reconnect that plex.tv rejects for the account token, signs out and opens Login', async () => {
  const t = setup({ session: noHomeSession, serverGet: unauthorized, reconnect: routeError('login') });
  t.launch.start();
  await flush();
  assert.deepEqual(t.log, ['home', 'reconnect', 'signOut', 'login']);
});

test('a 401 from the saved server, then a reconnect that plex.tv rejects for the user token, opens the user screen', async () => {
  const t = setup({ session: noHomeSession, serverGet: unauthorized, reconnect: routeError('users') });
  t.launch.start();
  await flush();
  assert.deepEqual(t.log, ['home', 'reconnect', 'users']);
});

test('a 401 from plex.tv for the account token in the background Home check signs out and opens Login', async () => {
  const t = setup({ session: noHomeSession, listUsers: routeError('login') });
  t.launch.start();
  await flush();
  assert.deepEqual(t.log, ['home', 'listUsers', 'signOut', 'login']);
});

test('an unreachable saved server is re-resolved, then Home reopens', async () => {
  const t = setup({
    session: noHomeSession,
    serverGet: async () => {
      throw new Error('timeout');
    },
  });
  t.launch.start();
  await flush();
  assert.deepEqual(t.log, ['home', 'reconnect', 'home', 'listUsers']);
});

test('an account token with no saved server opens the user screen; an empty store opens Login', () => {
  const a = setup({ session: { accountToken: 'acct' } });
  a.launch.start();
  assert.deepEqual(a.log, ['users']);
  const b = setup();
  b.launch.start();
  assert.deepEqual(b.log, ['login']);
});

test('after sign-in a Home account opens the user screen', async () => {
  const t = setup({ listUsers: async () => [{ id: 1 }] });
  await t.launch.afterSignIn();
  assert.deepEqual(t.log, ['listUsers', 'users']);
});

test('after sign-in a no-Home account opens Home', async () => {
  const t = setup({ listUsers: async () => null });
  await t.launch.afterSignIn();
  assert.deepEqual(t.log, ['listUsers', 'home']);
});

test('after sign-in a failed Home check (429 or plex.tv down) opens the user screen, which retries', async () => {
  const t = setup({
    listUsers: async () => {
      throw Object.assign(new Error('busy'), { status: 429 });
    },
  });
  await t.launch.afterSignIn();
  assert.deepEqual(t.log, ['listUsers', 'users']);
});

test('a Home that appears while the saved server is unreachable keeps the user screen: no Home after it, no re-saved record', async () => {
  const t = setup({
    session: noHomeSession,
    listUsers: async () => [{ id: 1 }],
    serverGet: async () => {
      throw new Error('timeout');
    },
  });
  t.launch.start();
  await flush();
  assert.equal(t.log.at(-1), 'users');
  assert.equal(t.log.includes('reconnect') && t.log.lastIndexOf('home') > t.log.indexOf('users'), false);
});

test('a Home user with a server opens Home and runs no Home check', async () => {
  const t = setup({
    session: { token: 'user-token', accountToken: 'acct', userId: 7, server: true },
    listUsers: async () => [{ id: 7 }],
  });
  t.launch.start();
  await flush();
  assert.deepEqual(t.log, ['home']);
});

test('the background check passes the server machine id from /identity to the connection', async () => {
  const t = setup({
    session: { token: 'lan-dev', accountToken: 'lan-dev', server: true },
    serverGet: async () => ({ machineIdentifier: 'abc123' }),
  });
  t.launch.start();
  await flush();
  assert.deepEqual(t.log, ['home', 'confirmServerId abc123']);
});
