// The artist page's Similar tab: similar artists the library holds, and the names of those it does not.

import { nameKey } from '../util/names.js';

/**
 * @param {import('../plex/server.js').Server} server
 * @param {string|number} artistKey
 * @param {Promise<any>} detailLoaded  Resolves the artist detail, or something falsy when it failed.
 * @returns {Promise<{ artists: any[], names: string[] }>} The library artists as tile items, and the `Similar[]` names not among them.
 *   A failed similar artists call gives no tiles; the names still come from the detail.
 */
export async function loadSimilarArtists(server, artistKey, detailLoaded) {
  const [artists, detail] = await Promise.all([server.similarArtists(artistKey).catch(() => []), detailLoaded]);
  const inLibrary = new Set(artists.map(a => nameKey(a.title)));
  const names = ((detail && detail.Similar) || []).map(t => t.tag).filter(n => !inLibrary.has(nameKey(n)));
  return { artists, names };
}
