// Similar albums: the albums of other artists that share the most styles with the album shown.
import { h } from '../util/dom.js';

export const SIMILAR_MAX = 6; // tiles in the column; two rows of three
const PER_ARTIST = 2;
const TILE = 112; // cover size

/**
 * The albums of other artists in the style answers, most styles shared first. An album's styles shared is the number of answers that list it.
 * Ties keep the order the answers list them.
 * @param {any[][]} lists  One answer per style of the album.
 * @param {string} artistKey  The album's artist (`parentRatingKey`); its own albums are left out.
 * @param {number} [max]
 */
export function rankSimilar(lists, artistKey, max = SIMILAR_MAX) {
  const found = new Map();
  for (const list of lists) {
    for (const album of list) {
      if (album.parentRatingKey === artistKey) continue;
      const hit = found.get(album.ratingKey);
      if (hit) hit.shared++;
      else found.set(album.ratingKey, { album, shared: 1, order: found.size });
    }
  }
  const perArtist = {};
  return [...found.values()]
    .sort((a, b) => b.shared - a.shared || a.order - b.order)
    .map(f => f.album)
    .filter(album => {
      perArtist[album.parentRatingKey] = (perArtist[album.parentRatingKey] || 0) + 1;
      return perArtist[album.parentRatingKey] <= PER_ARTIST;
    })
    .slice(0, max);
}

/**
 * The Similar albums block: a heading and one cover tile per album.
 * @param {HTMLElement} parent
 * @param {any[]} albums
 * @param {{ image(path: string, w: number, h: number): string }} server
 */
export function createSimilar(parent, albums, server) {
  const el = h('div', 'similar-albums', parent);
  h('div', 'similar-title', el).textContent = 'Similar albums';
  const row = h('div', 'similar-tiles', el);
  albums.forEach(album => {
    const tile = h('div', 'similar-tile', row);
    tile.setAttribute('role', 'img');
    tile.setAttribute('aria-label', album.title + ' · ' + album.parentTitle);
    h('img', 'similar-cover', tile).src = server.image(album.thumb, TILE, TILE);
  });
  return { el };
}
