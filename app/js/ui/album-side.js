// The album page's right column: About this album, then Similar albums.
// Both blocks are made once. A load starts the two parts again, and each block is put in the column, filled, when its data lands.
import { h } from '../util/dom.js';
import { createAbout } from './about.js';
import { createPart } from './part.js';
import { createSimilar } from './similar-albums.js';

const REVIEW_CHARS = 120; // about six lines at 28 px in the 400 px column

/**
 * @param {HTMLElement} screenEl  The page; the loaders go here, not in the column.
 * @param {object} deps
 * @param {{ open(text: string): void }} deps.panel
 * @param {{ image(path: string, w: number, h: number): string }} deps.server
 * @param {(key: string, tag: { id: number, tag: string }) => void} deps.onTag  OK on a chip.
 * @param {(album: any) => void} deps.onOpen  OK on a similar album.
 * @param {import('../util/timers.js').Timers} [deps.timers]
 */
export function createAlbumSide(screenEl, { panel, server, onTag, onOpen, timers }) {
  const el = h('div', 'album-side', screenEl);
  const about = createAbout(null, panel, onTag, { chars: REVIEW_CHARS, className: 'album-about', leftExits: true });
  const similar = createSimilar(server, onOpen);
  const aboutPart = createPart(about.el, screenEl, 'about-loader', timers);
  const similarPart = createPart(similar.el, screenEl, 'similar-loader', timers);
  let aboutPlaced = false;
  /** About is in the column and has an item to focus. */
  const aboutFocusable = () => aboutPlaced && about.hasItems;
  let hasSimilar = false;
  let focus = false;
  let part = 'about'; // the block with focus: 'about' or 'similar'

  const render = () => {
    about.setFocus(focus && part === 'about' && aboutFocusable());
    similar.setFocus(focus && part === 'similar' && hasSimilar);
  };
  /** Puts a block in the column, or takes it out. */
  const place = (block, on) => {
    if (on && block.el.parentNode !== el) el.appendChild(block.el);
    if (!on && block.el.parentNode === el) el.removeChild(block.el);
  };

  return {
    el,
    /** True when the column has an item to focus. */
    get hasContent() {
      return aboutFocusable() || hasSimilar;
    },
    /** A new album is loading: both blocks leave the column and both parts start again. */
    start() {
      aboutPlaced = false;
      hasSimilar = false;
      focus = false;
      place(about, false);
      place(similar, false);
      render();
      aboutPart.start();
      similarPart.start();
    },
    /**
     * @param {any | null} detail  The album detail, or null for an album the server has no About for.
     * @param {{ label: string, value: string }[]} [facts]
     */
    showAbout(detail, facts) {
      aboutPlaced = !!detail;
      if (detail) {
        about.set(detail, facts);
        about.show(true);
      }
      place(about, aboutPlaced);
      aboutPart.done();
    },
    /** @param {any[]} albums  The similar albums; none leaves the block out. */
    showSimilar(albums) {
      hasSimilar = albums.length > 0;
      if (hasSimilar) similar.set(albums);
      place(similar, hasSimilar);
      similarPart.done();
    },
    /** Gives the column focus on its first block (true) or takes it back (false). */
    setFocus(on) {
      if (on && !focus) part = aboutFocusable() ? 'about' : 'similar';
      focus = on;
      render();
    },
    /** Returns false for a key the column does not use. */
    onKey(action) {
      if (part === 'about') {
        if (action === 'down' && hasSimilar && about.atEnd()) {
          part = 'similar';
          render();
          return true;
        }
        return about.onKey(action);
      }
      if (similar.onKey(action)) return true;
      if (action === 'up' && aboutFocusable()) {
        part = 'about';
        about.setFocus(true, true);
        render();
        return true;
      }
      return false;
    },
  };
}
