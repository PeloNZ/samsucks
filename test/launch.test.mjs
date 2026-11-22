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

test('a 401 from the saved server signs out and opens Login', async () => {
  const t = setup({
    session: noHomeSession,
    serverGet: async () => {
      throw Object.assign(new Error('unauthorized'), { status: 401 });
    },
  });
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
  assert.deepEqual(t.log, ['home', 'listUsers', 'reconnect', 'home']);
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
