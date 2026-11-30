// The artist page's Similar tab: similar artists the library holds, and the names of those it does not.

/** Compares names: lower case, one space between words, no leading "the ". */
const nameKey = name =>
  name
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^the /, '');

/**
 * @param {import('../plex/server.js').Server} server
 * @param {string|number} artistKey
 * @param {Promise<any>} detailLoaded  Resolves the artist detail, or something falsy when it failed.
 * @returns {Promise<{ artists: any[], names: string[] }>} The library artists as tile items, and the `Similar[]` names not among them.
 */
export async function loadSimilar(server, artistKey, detailLoaded) {
  const [artists, detail] = await Promise.all([server.similarArtists(artistKey), detailLoaded]);
  const inLibrary = new Set(artists.map(a => nameKey(a.title)));
  const names = ((detail && detail.Similar) || []).map(t => t.tag).filter(n => !inLibrary.has(nameKey(n)));
  return { artists, names };
}
