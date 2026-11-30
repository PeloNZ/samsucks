// What the artist page's Popular tab shows besides the popular tracks.
import { compareRelease } from './release-order.js';

/**
 * The newest album of any type: by `originallyAvailableAt`, then `year`. An album with no date is the oldest.
 * @param {any[]} albums
 * @returns {any | null}
 */
export function latestRelease(albums) {
  let best = null;
  for (const album of albums) {
    if (!best || compareRelease(album, best) > 0) best = album;
  }
  return best;
}

/**
 * The Most played rows: the first track of each title, in the server's order, with its play count.
 * A song on several albums comes back once per album, each copy with the same count.
 * @param {any[]} tracks  Tracks sorted by `viewCount:desc`.
 * @returns {{ track: any, count: number }[]}
 */
export function mostPlayedRows(tracks) {
  const seen = new Set();
  const rows = [];
  for (const track of tracks) {
    if (seen.has(track.title)) continue;
    seen.add(track.title);
    rows.push({ track, count: track.viewCount });
  }
  return rows;
}
