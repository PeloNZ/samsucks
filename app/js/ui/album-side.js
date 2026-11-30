// The album page's right column: About this album.
// The block is made once. A load starts the part again, and the block is put in the column, filled, when its data lands.
import { h } from '../util/dom.js';
import { createAbout } from './about.js';
import { createPart } from './part.js';

const REVIEW_CHARS = 280; // about twelve lines at 28 px in the 400 px column

/**
 * @param {HTMLElement} screenEl  The page; the loader goes here, not in the column.
 * @param {object} deps
 * @param {{ open(text: string): void }} deps.panel
 * @param {(key: string, tag: { id: number, tag: string }) => void} deps.onTag  OK on a chip.
 * @param {import('../util/timers.js').Timers} [deps.timers]
 */
export function createAlbumSide(screenEl, { panel, onTag, timers }) {
  const el = h('div', 'album-side', screenEl);
  const about = createAbout(null, panel, onTag, { chars: REVIEW_CHARS, className: 'album-about', leftExits: true });
  const aboutPart = createPart(about.el, screenEl, 'about-loader', timers);
  let aboutPlaced = false;
  let focus = false;
  let atEnd = false;

  const render = () => about.setFocus(focus && aboutPlaced && about.hasItems, atEnd);
  /** Puts About in the column, or takes it out. */
  const place = on => {
    if (on && about.el.parentNode !== el) el.appendChild(about.el);
    if (!on && about.el.parentNode === el) el.removeChild(about.el);
  };

  return {
    el,
    /** True when the column has an item to focus. */
    get hasContent() {
      return aboutPlaced && about.hasItems;
    },
    /** A new album is loading: About leaves the column and its part starts again. */
    start() {
      aboutPlaced = false;
      focus = false;
      place(false);
      render();
      aboutPart.start();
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
      place(aboutPlaced);
      aboutPart.done();
    },
    /** Gives the column focus (true) or takes it back (false). It starts on the first row, or on the last with `last`. */
    setFocus(on, last = false) {
      atEnd = last;
      focus = on;
      render();
    },
    /** Returns false for a key the column does not use, which includes Down from its last row. */
    onKey(action) {
      if (action === 'down' && about.atEnd()) return false;
      return about.onKey(action);
    },
  };
}
