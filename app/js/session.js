// Who is signed in and which server we're talking to. A plain object.
// connection.js writes it; connection.restore() fills it from the store at boot.
// It is empty until boot calls restore().
import * as store from './util/store.js';
import { clearHomeCaches } from './util/home-cache.js';
import { VIEW_KEY_PREFIX } from './library-view.js';
import { music } from './music/session.js';

// `token` is the active user's plex.tv token. `accountToken` is the full member's token from the
// Sign-in code; only listUsers and switchUser use it. The active user and server stay in memory.
/**
 * @type {{
 *   token: string | null,
 *   accountToken: string | null,
 *   user: { title: string, thumb?: string, uuid?: string } | null,
 *   userId: number | null,
 *   restricted: boolean,
 *   protected: boolean,
 *   server: import('./plex/server.js').Server | null,
 * }}
 */
export const session = {
  token: null,
  accountToken: null,
  user: null,
  userId: null,
  restricted: false,
  protected: false,
  server: null,
};

export function signOut() {
  music.clear();
  session.token = null;
  session.accountToken = null;
  session.user = null;
  session.userId = null;
  session.restricted = false;
  session.protected = false;
  session.server = null;
  store.set('token', undefined);
  store.set('user', undefined);
  store.set('server', undefined);
  store.set('noHome', undefined);
  clearHomeCaches();
  store.removeAll(VIEW_KEY_PREFIX);
  store.set('serverId', undefined);
}
