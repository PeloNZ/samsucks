// The artist's About content: the bio in one box, cut to fit, and the style and mood chips.
import { h, toggleClass } from '../util/dom.js';

const ROWS = ['Style', 'Mood']; // chips: styles, then moods

const BIO_CHARS = 400; // about four lines at 28 px in the 1728 px box

/**
 * An artist has About content when it has a bio, a style or a mood.
 * @param {any} detail  The artist detail.
 */
export const hasAbout = detail => !!detail && !!(detail.summary || (detail.Style || []).length || (detail.Mood || []).length);

/** The text cut at a word to about `BIO_CHARS` characters, with an ellipsis, or whole when it is short. */
export function cutText(text, chars = BIO_CHARS) {
  if (text.length <= chars) return text;
  const cut = text.slice(0, chars);
  return cut.slice(0, cut.lastIndexOf(' ') > 0 ? cut.lastIndexOf(' ') : chars).replace(/[\s.,;:]+$/, '') + '…';
}

/**
 * The About view: a focusable bio box that opens the full text in the panel, then a row of style chips and a row of mood chips.
 * OK on a chip calls `onTag` with its row key ('Style' or 'Mood') and the tag.
 * @param {HTMLElement} parent
 * @param {any} detail  The artist detail.
 * @param {{ open(text: string): void }} panel
 * @param {(key: string, tag: { id: number, tag: string }) => void} [onTag]
 */
export function createAbout(parent, detail, panel, onTag) {
  const el = h('div', 'artist-about hidden', parent);
  const bio = detail.summary ? h('div', 'about-bio', el) : null;
  if (bio) bio.textContent = cutText(detail.summary);
  /** The focusable rows, top to bottom: the bio box (one item) and each chip row. */
  const rows = bio ? [[bio]] : [];
  /** The tag source of each row in `rows`: null for the bio, else the row key and its tags. */
  const sources = bio ? [null] : [];
  ROWS.forEach(key => {
    const tags = detail[key] || [];
    if (!tags.length) return;
    const row = h('div', 'about-chips', el);
    sources.push({ key, tags });
    rows.push(
      tags.map(t => {
        const chip = h('div', 'about-chip', row);
        chip.textContent = t.tag;
        return chip;
      }),
    );
  });
  let focus = false;
  let r = 0;
  let c = 0;
  const render = () => rows.forEach((row, i) => row.forEach((item, j) => toggleClass(item, 'focus', focus && i === r && j === c)));
  return {
    el,
    /** Shows or hides the view; it takes no focus until the screen gives it. */
    show(on) {
      toggleClass(el, 'hidden', !on);
    },
    /** Gives the view focus (true) or takes it back (false). */
    setFocus(on) {
      if (on && !focus) {
        r = 0;
        c = 0;
      }
      focus = on;
      render();
    },
    /** Returns false for a key the view does not use: Up from its first item, Back, and the rest. */
    onKey(action) {
      if (action === 'enter') {
        if (sources[r]) {
          if (onTag) onTag(sources[r].key, sources[r].tags[c]);
        } else panel.open(detail.summary);
      } else if (action === 'up') {
        if (r === 0) return false;
        r--;
        c = Math.min(c, rows[r].length - 1);
      } else if (action === 'down') {
        if (r < rows.length - 1) {
          r++;
          c = Math.min(c, rows[r].length - 1);
        }
      } else if (action === 'left') c = Math.max(0, c - 1);
      else if (action === 'right') c = Math.min(rows[r].length - 1, c + 1);
      else return false;
      render();
      return true;
    },
  };
}
