// The Home cache holds one user's hubs on one server, one entry per pair.
// A user reads only their own entry, so a switch never paints another user's titles.
import * as store from './store.js';

const PREFIX = 'homeCache.';

function keyFor(session) {
  if (!session.server) return null;
  return PREFIX + (session.userId == null ? 'none' : session.userId) + '.' + session.server.id;
}

/** @returns {{ sections: object[], hubs: object[] } | undefined} */
export function readHomeCache(session) {
  const key = keyFor(session);
  return key ? store.get(key) : undefined;
}

export function writeHomeCache(session, data) {
  const key = keyFor(session);
  if (key) store.set(key, data);
}

// Removes every cache, including an entry the previous version wrote as `homeCache`.
export function clearHomeCaches() {
  store.removeAll('homeCache');
}
