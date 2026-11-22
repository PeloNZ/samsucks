// Who is signed in and which server we're talking to. A plain object.
// connection.js writes it; connection.restore() fills it from the store at boot.
// It is empty until boot calls restore().
import * as store from './util/store.js';

/** @type {{ token: string | null, user: { title: string, thumb?: string, uuid?: string } | null, server: import('./plex/server.js').Server | null }} */
export const session = {
  token: null,
  user: null,
  server: null,
};

export function signOut() {
  session.token = null;
  session.user = null;
  session.server = null;
  store.set('token', undefined);
  store.set('user', undefined);
  store.set('server', undefined);
  store.set('homeCache', undefined);
}
