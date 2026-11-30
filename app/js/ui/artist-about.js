// The artist's About content: the bio in one box, cut to fit, and the style and mood chips.
import { h, toggleClass } from '../util/dom.js';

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
 * The About view: a focusable bio box that opens the full text in the panel.
 * @param {HTMLElement} parent
 * @param {any} detail  The artist detail.
 * @param {{ open(text: string): void }} panel
 */
export function createAbout(parent, detail, panel) {
  const el = h('div', 'artist-about hidden', parent);
  const bio = detail.summary ? h('div', 'about-bio', el) : null;
  if (bio) bio.textContent = cutText(detail.summary);
  let focus = false;
  const render = () => {
    if (bio) toggleClass(bio, 'focus', focus);
  };
  return {
    el,
    /** Shows or hides the view; it takes no focus until the screen gives it. */
    show(on) {
      toggleClass(el, 'hidden', !on);
    },
    /** Gives the view focus (true) or takes it back (false). */
    setFocus(on) {
      focus = on;
      render();
    },
    /** Returns false for a key the view does not use: Up from its first item, Back, and the rest. */
    onKey(action) {
      if (action === 'enter' && bio) panel.open(detail.summary);
      return action === 'enter' || action === 'down' || action === 'left' || action === 'right';
    },
  };
}
