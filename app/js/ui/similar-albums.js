// Similar albums: the albums of other artists that share the most styles with the album shown.
import { h, setText, toggleClass } from '../util/dom.js';

export const SIMILAR_MAX = 6; // tiles in the column; two rows of three
const PER_ARTIST = 2;
const TILE = 112; // cover size
const PER_ROW = 3;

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
 * The Similar albums block: a heading and one cover tile per album, three to a row.
 * Left from the first tile of a row, Up from the first row and Back return false so the screen can use them. OK calls `onOpen` with the album.
 * @param {HTMLElement} parent
 * @param {any[]} albums
 * @param {{ image(path: string, w: number, h: number): string }} server
 * @param {(album: any) => void} onOpen
 */
export function createSimilar(parent, albums, server, onOpen) {
  const el = h('div', 'similar-albums', parent);
  h('div', 'similar-title', el).textContent = 'Similar albums';
  const row = h('div', 'similar-tiles', el);
  const names = albums.map(album => album.title + ' · ' + album.parentTitle);
  const caption = h('div', 'similar-name', el);
  const tiles = albums.map((album, j) => {
    const tile = h('div', 'similar-tile', row);
    tile.setAttribute('role', 'img');
    tile.setAttribute('aria-label', names[j]);
    h('img', 'similar-cover', tile).src = server.image(album.thumb, TILE, TILE);
    return tile;
  });
  let focus = false;
  let i = 0;
  const render = () => {
    tiles.forEach((t, j) => toggleClass(t, 'focus', focus && j === i));
    setText(caption, focus ? names[i] : '');
  };
  return {
    el,
    /** Gives the block focus on its first tile (true) or takes it back (false). */
    setFocus(on) {
      if (on && !focus) i = 0;
      focus = on;
      render();
    },
    onKey(action) {
      if (action === 'enter') onOpen(albums[i]);
      else if (action === 'left') {
        if (i % PER_ROW === 0) return false;
        i--;
      } else if (action === 'right') i = Math.min(albums.length - 1, i + (i % PER_ROW === PER_ROW - 1 ? 0 : 1));
      else if (action === 'up') {
        if (i < PER_ROW) return false;
        i -= PER_ROW;
      } else if (action === 'down') i = Math.min(albums.length - 1, i + PER_ROW);
      else return false;
      render();
      return true;
    },
  };
}
