// How the music pages order albums by release. One module holds both orders so the rules sit side by side.

/**
 * Compares two albums by `originallyAvailableAt`, then `year`. An album with no date is older than any dated one.
 * The Popular tab's latest release uses it.
 */
export const compareRelease = (a, b) =>
  (a.originallyAvailableAt || '').localeCompare(b.originallyAvailableAt || '') || (a.year || 0) - (b.year || 0);

/**
 * The albums, oldest first, for the album strip. An album with no `originallyAvailableAt` sorts by its year, and one with neither goes last.
 * Equal dates keep the server's order (Chromium 56 sorts unstably).
 * @param {any[]} albums
 */
export function oldestFirst(albums) {
  const when = a => a.originallyAvailableAt || (a.year ? String(a.year) : '9999');
  return albums
    .map((a, i) => ({ a, i }))
    .sort((x, y) => (when(x.a) < when(y.a) ? -1 : when(x.a) > when(y.a) ? 1 : x.i - y.i))
    .map(x => x.a);
}
