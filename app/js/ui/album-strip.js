// The album strip: the artist's album covers in a row, a pooled set of tiles on a track that moves by transform.
import { h, setStyle, setTransform, toggleClass } from '../util/dom.js';
import { createPool } from './pool.js';
import { music } from '../music/session.js';

const TILE = 96; // cover size
const STEP = TILE + 16;
const WIDTH = 1728; // 96 px margin each side
const POOL = Math.floor(WIDTH / STEP) + 2;

/**
 * @param {HTMLElement} parent
 * @param {{ image(path: string, w: number, h: number): string }} server
 */
export function createAlbumStrip(parent, server) {
  const el = h('div', 'album-strip', parent);
  const track = h('div', 'strip-track', el);
  /** @type {{ el: any, index: number, img: any, note: any }[]} */
  const tiles = [];
  for (let i = 0; i < POOL; i++) {
    const tile = h('div', 'strip-tile', track);
    tile.setAttribute('role', 'img');
    setStyle(tile, 'visibility', 'hidden');
    const img = h('img', 'strip-cover', tile);
    const note = h('div', 'strip-note', tile); // the mark of the playing album, as on a tile
    note.textContent = '♪';
    tiles.push({ el: tile, index: -1, img, note });
  }
  /** @type {any[]} */
  let albums = [];
  let index = -1; // the album shown
  let focus = false;
  const pool = createPool(POOL, {
    onAssign(slot, i) {
      const t = tiles[slot];
      t.el.setAttribute('aria-label', albums[i].title);
      t.img.src = server.image(albums[i].thumb, TILE, TILE);
      t.index = i;
      mark(t);
      setStyle(t.el, 'visibility', '');
      setTransform(t.el, 'translateX(' + i * STEP + 'px)');
    },
    onHide: slot => {
      tiles[slot].index = -1;
      setStyle(tiles[slot].el, 'visibility', 'hidden');
    },
  });
  const mark = t => toggleClass(t.note, 'on', t.index >= 0 && albums[t.index].ratingKey === music.currentAlbumKey());
  function render() {
    const first = Math.max(0, Math.min(index - 3, albums.length - Math.floor(WIDTH / STEP)));
    pool.show(first, Math.min(albums.length, first + POOL));
    setTransform(track, 'translateX(' + -first * STEP + 'px)');
    for (const t of tiles) toggleClass(t.el, 'focus', focus && t.index === index);
  }
  return {
    /** True when the strip knows the album shown, so focus can go to it. */
    get hasCurrent() {
      return index >= 0;
    },
    /** Shows these albums, with the one whose ratingKey is `currentKey` as the album shown. */
    set(list, currentKey) {
      albums = list;
      index = albums.findIndex(a => a.ratingKey === currentKey);
      render();
    },
    /** Moves the album shown one step (-1 or 1). Returns the new album, or null at either end. */
    step(by) {
      const next = index + by;
      if (next < 0 || next >= albums.length) return null;
      index = next;
      render();
      return albums[next];
    },
    /** Shows or hides the playing album's mark; the owner calls it when the music session changes. */
    markPlaying() {
      tiles.forEach(mark);
    },
    /** Gives the strip the focus mark (true) or takes it back (false). */
    setFocus(on) {
      focus = on;
      render();
    },
  };
}
