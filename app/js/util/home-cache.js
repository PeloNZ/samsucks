// The Home cache holds one user's hubs on one server, one entry per pair.
// A user reads only their own entry, so a switch never paints another user's titles.
import * as store from './store.js';

const PREFIX = 'homeCache.';

// `owner` is `{ userId, server }`: the session, or a copy of it taken when a load started.
function keyFor(owner) {
  if (!owner.server) return null;
  return PREFIX + (owner.userId == null ? 'none' : owner.userId) + '.' + owner.server.id;
}

/** @returns {{ sections: object[], hubs: object[] } | undefined} */
export function readHomeCache(owner) {
  const key = keyFor(owner);
  return key ? store.get(key) : undefined;
}

export function writeHomeCache(owner, data) {
  const key = keyFor(owner);
  if (key) store.set(key, data);
}

// Removes every Home cache entry, whatever its user and server.
export function clearHomeCaches() {
  store.removeAll('homeCache');
}
