// The Go to artist list: an overlay over the album page that lists the artists on a track.
// While it is open it takes every key: Up and Down move between names in the library, OK opens one, Back closes.
// A name not in the library is dimmed, marked, and skipped by focus.
import { h, setStyle, setText, toggleClass } from '../util/dom.js';
import { createOverlay } from './overlay.js';

const POOL = 8; // names shown; a longer credit is cut

/**
 * @param {HTMLElement} parent  The screen the list covers.
 * @param {(artist: any) => void} onPick  Called with the library artist of the name that OK chose.
 */
export function createArtistList(parent, onPick) {
  const el = h('div', 'artist-list', parent);
  el.setAttribute('role', 'dialog');
  const rows = [];
  for (let i = 0; i < POOL; i++) {
    const row = h('div', 'artist-list-row', el);
    rows.push({ el: row, name: h('span', 'artist-list-name', row), note: h('span', 'artist-list-note', row) });
    setStyle(row, 'visibility', 'hidden');
  }
  /** @type {{ name: string, artist: any }[]} */
  let entries = [];
  let focus = 0;
  const overlay = createOverlay(el);

  const render = () => {
    rows.forEach((row, i) => {
      toggleClass(row.el, 'focus', i === focus && !!entries[i] && !!entries[i].artist);
    });
  };
  const move = by => {
    for (let i = focus + by; i >= 0 && i < entries.length; i += by) {
      if (entries[i].artist) {
        focus = i;
        break;
      }
    }
    render();
  };

  return {
    el,
    get isOpen() {
      return overlay.isOpen;
    },
    /**
     * Shows the names, focus on the first one in the library.
     * @param {{ name: string, artist: any }[]} list  Each name with its library artist, or null when it is not in the library.
     */
    open(list) {
      entries = list.slice(0, POOL);
      rows.forEach((row, i) => {
        const entry = entries[i];
        setStyle(row.el, 'visibility', entry ? '' : 'hidden');
        setText(row.name, entry ? entry.name : '');
        setText(row.note, entry && !entry.artist ? 'not in your library' : '');
        toggleClass(row.el, 'dim', !!entry && !entry.artist);
      });
      focus = Math.max(
        0,
        entries.findIndex(e => e.artist),
      );
      render();
      overlay.open();
    },
    /** Handles every key while open. Returns true. */
    onKey(action) {
      if (action === 'down') move(1);
      else if (action === 'up') move(-1);
      else if (action === 'back') overlay.close();
      else if (action === 'enter' && entries[focus] && entries[focus].artist) {
        const artist = entries[focus].artist;
        overlay.close();
        onPick(artist);
      }
      return true;
    },
  };
}
