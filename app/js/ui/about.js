// The About content of an artist or an album: the bio or review in one box, cut to fit, and the style and mood chips.
import { h, setText, toggleClass } from '../util/dom.js';
import { setParagraphs } from './paragraphs.js';

const ROWS = ['Style', 'Mood']; // chips: styles, then moods

const BIO_CHARS = 400; // about four lines at 30 px in the 1728 px box

/**
 * An artist has About content when it has a bio, a style or a mood.
 * @param {any} detail  The artist detail.
 */
export const hasAbout = detail => !!detail && !!(detail.summary || (detail.Style || []).length || (detail.Mood || []).length);

/** The text cut at a word to about `BIO_CHARS` characters, with an ellipsis, or whole when it is short. */
function cutText(text, chars = BIO_CHARS) {
  if (text.length <= chars) return text;
  const cut = text.slice(0, chars);
  const space = cut.lastIndexOf(' ');
  return cut.slice(0, space > 0 ? space : chars).replace(/[\s.,;:]+$/, '') + '…';
}

/**
 * The About view: a focusable bio box that opens the full text in the panel, then a row of style chips and a row of mood chips.
 * It is built once and filled by `set(detail)`, again for each detail: the elements are reused, and one is made only when a detail needs more
 * of a kind than any before it. Parts a detail has no content for are taken out of the view.
 * OK on a chip calls `onTag` with its row key ('Style' or 'Mood') and the tag.
 * `chars` sets where the text is cut; `className` is added to the view.
 * With `leftExits`, Left from the first item of a row returns false so the screen can take focus back.
 * @param {HTMLElement | null} parent  Where the view goes; null leaves it out of the page until the caller adds `el`.
 * @param {{ open(text: string): void }} panel
 * @param {(key: string, tag: { id: number, tag: string }) => void} [onTag]
 * @param {{ chars?: number, className?: string, leftExits?: boolean }} [options]
 */
export function createAbout(parent, panel, onTag, { chars, className = '', leftExits = false } = {}) {
  const el = h('div', ('about hidden ' + className).trim(), parent);
  const bio = h('div', 'about-bio', null);
  /** The fact lines made so far: [line, label, value]. */
  const factLines = [];
  /** The chip row of each key and the chips made for it. */
  const chipRows = ROWS.map(key => ({ key, el: h('div', 'about-chips', null), chips: [] }));
  let detail = null;
  /** The focusable rows, top to bottom: the bio box (one item) and each chip row. */
  let rows = [];
  /** The tag source of each row in `rows`: null for the bio, else the row key and its tags. */
  let sources = [];
  let focus = false;
  let r = 0;
  let c = 0;
  const render = () => rows.forEach((row, i) => row.forEach((item, j) => toggleClass(item, 'focus', focus && i === r && j === c)));
  const clear = () => {
    while (el.children.length) el.removeChild(el.children[0]);
    chipRows.forEach(row => {
      while (row.el.children.length) row.el.removeChild(row.el.children[0]);
    });
  };
  return {
    el,
    /**
     * Fills the view from a detail. `facts` are plain label and value lines between the text box and the chips.
     * @param {any} next  The artist or album detail.
     * @param {{ label: string, value: string }[]} [facts]
     */
    set(next, facts = []) {
      detail = next;
      clear();
      rows = [];
      sources = [];
      if (detail.summary) {
        setParagraphs(bio, cutText(detail.summary, chars));
        el.appendChild(bio);
        rows.push([bio]);
        sources.push(null);
      }
      facts.forEach((f, i) => {
        if (!factLines[i]) {
          const line = h('div', 'about-fact', null);
          factLines[i] = { line, label: h('span', 'about-fact-label', line), value: h('span', 'about-fact-value', line) };
        }
        setText(factLines[i].label, f.label);
        setText(factLines[i].value, f.value);
        el.appendChild(factLines[i].line);
      });
      chipRows.forEach(row => {
        const tags = detail[row.key] || [];
        if (!tags.length) return;
        while (row.chips.length < tags.length) row.chips.push(h('div', 'about-chip', null));
        tags.forEach((t, i) => {
          setText(row.chips[i], t.tag);
          row.el.appendChild(row.chips[i]);
        });
        el.appendChild(row.el);
        sources.push({ key: row.key, tags });
        rows.push(row.chips.slice(0, tags.length));
      });
      r = 0;
      c = 0;
      render();
    },
    /** Shows or hides the view; it takes no focus until the screen gives it. */
    show(on) {
      toggleClass(el, 'hidden', !on);
    },
    /** Gives the view focus (true) or takes it back (false). It starts on the first row, or on the last with `atEnd`. */
    setFocus(on, atEnd = false) {
      if (on && !focus) {
        r = atEnd ? rows.length - 1 : 0;
        c = 0;
      }
      focus = on;
      render();
    },
    /** True when the view has an item to focus: the text box or a chip. Fact lines take no focus. */
    get hasItems() {
      return rows.length > 0;
    },
    /** True when the focus is on the last row. */
    atEnd: () => r === rows.length - 1,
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
      } else if (action === 'left') {
        if (leftExits && c === 0) return false;
        c = Math.max(0, c - 1);
      } else if (action === 'right') c = Math.min(rows[r].length - 1, c + 1);
      else return false;
      render();
      return true;
    },
  };
}
