// Where launch and sign-in send the viewer: Home, the user screen or Login.
import { warn } from './util/log.js';

/**
 * @param {{
 *   session: { token: string | null, accountToken: string | null, userId?: number | null, server: { get(path: string): Promise<any> } | null },
 *   connection: { listUsers(): Promise<any[] | null>, reconnect(): Promise<any>, confirmServerId(id: string): void },
 *   signOut: () => void,
 *   go: { home: () => void, users: () => void, login: () => void },
 * }} deps
 */
export function createLaunch({ session, connection, signOut, go }) {
  function loginAgain() {
    signOut();
    go.login();
  }

  // Sends the viewer where a failed plex.tv call's `route` says (see connection.js). False when it has none.
  function reroute(e) {
    if (e.route === 'login') loginAgain();
    else if (e.route === 'users') go.users();
    else return false;
    return true;
  }

  // A Home that appeared since the flag was set: pick a user. An error with no route (a 429 included) keeps Home.
  // Only a no-Home account runs it: a Home user is already picked, and the dev LAN shortcut has no account.
  async function checkHome() {
    if (session.accountToken === 'lan-dev' || session.userId != null) return;
    try {
      if (await connection.listUsers()) go.users();
    } catch (/** @type {any} */ e) {
      if (!reroute(e)) warn('Home check failed', e.message);
    }
  }

  // Re-checks the saved connection. A server 401 (or any failure) re-resolves the server through
  // plex.tv. True when the connection works or was re-resolved; false when the viewer was rerouted.
  async function probe() {
    try {
      const id = await session.server.get('/identity');
      if (id && id.machineIdentifier) connection.confirmServerId(id.machineIdentifier);
    } catch (/** @type {any} */ e) {
      warn('saved server unreachable, re-resolving', e.message);
      try {
        await connection.reconnect();
        go.home();
      } catch (err) {
        if (reroute(err)) return false;
      }
    }
    return true;
  }

  // Home is already painted from cache. The Home check runs last: its user screen must not be
  // replaced by the Home that a re-resolved connection opens.
  async function verify() {
    if (await probe()) await checkHome();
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
      } catch (/** @type {any} */ e) {
        warn('Home check failed', e.message);
      }
      if (hasHome) go.users();
      else go.home();
    },
  };
}
