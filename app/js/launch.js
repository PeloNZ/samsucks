// Where launch and sign-in send the viewer: Home, the user screen or Login.
import { warn } from './util/log.js';

/**
 * @param {{
 *   session: { token: string | null, accountToken: string | null, server: { get(path: string): Promise<any> } | null },
 *   connection: { listUsers(): Promise<any[] | null>, reconnect(): Promise<any> },
 *   signOut: () => void,
 *   go: { home: () => void, users: () => void, login: () => void },
 * }} deps
 */
export function createLaunch({ session, connection, signOut, go }) {
  // A Home that appeared since the flag was set: pick a user. Any error (a 429 included) keeps Home.
  async function checkHome() {
    if (session.accountToken === 'lan-dev') return;
    try {
      if (await connection.listUsers()) go.users();
    } catch (e) {
      warn('Home check failed', e.message);
    }
  }

  function loginAgain() {
    signOut();
    go.login();
  }

  // Home already painted from cache; make sure the saved connection still works.
  async function verify() {
    checkHome();
    try {
      await session.server.get('/identity');
    } catch (e) {
      if (e.status === 401) {
        loginAgain();
        return;
      }
      warn('saved server unreachable, re-resolving', e.message);
      try {
        await connection.reconnect();
        go.home();
      } catch (err) {
        if (err.status === 401) loginAgain();
      }
    }
  }

  return {
    start() {
      if (session.token && session.server) {
        // Only the dev LAN shortcut and a no-Home account restore a user and a server.
        go.home();
        verify();
      } else if (session.accountToken) {
        go.users();
      } else {
        go.login();
      }
    },

    // A Home account picks a user; a no-Home account opens Home. A failed check goes to the user
    // screen, which shows the error and retries on Enter.
    async afterSignIn() {
      let hasHome = true;
      try {
        hasHome = !!(await connection.listUsers());
      } catch (e) {
        warn('Home check failed', e.message);
      }
      if (hasHome) go.users();
      else go.home();
    },
  };
}
