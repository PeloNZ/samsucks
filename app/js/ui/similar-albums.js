// Similar albums: the albums of other artists that share the most styles with the album shown, in a grid below the album.
import { h } from '../util/dom.js';
import { Grid } from './grid.js';
import { registry } from '../features/index.js';

const SIMILAR_MAX = 6; // tiles in the grid: one row of six
const PER_ARTIST = 2;
const TITLE_H = 60; // the heading's height above the grid
const GRID_H = 360; // one row of tiles and its caption
const GAP_X = 64; // as the Albums library grid: six 240 px tiles fill the width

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
 * The Similar albums block: a heading over a pooled grid of the Albums library grid's tile kind, one row of `SIMILAR_MAX` tiles.
 * The grid is built once and filled by `set(albums)`, so no element is made after that.
 * @param {(album: any) => void} onOpen  OK on an album.
 */
export function createSimilarGrid(onOpen) {
  const el = h('div', 'similar-albums');
  h('div', 'similar-title', el).textContent = 'Similar albums';
  let albums = [];
  const tile = registry.kinds.square;
  const grid = new Grid({
    top: TITLE_H,
    height: GRID_H,
    kind: 'square',
    cols: tile.cols,
    gapX: GAP_X,
    getItem: i => albums[i],
    onSelect: onOpen,
  });
  el.appendChild(grid.el);
  return {
    el,
    grid,
    /** Shows these albums (at most `SIMILAR_MAX`), from the first tile. */
    set(next) {
      albums = next;
      grid.reset();
      grid.setTotal(albums.length);
    },
  };
}
