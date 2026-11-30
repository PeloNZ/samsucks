// The Popular tab's content: labelled lists of track rows, scrolled by transform. A focusable entry is a track row.
import { h, setText, setTransform, toggleClass } from '../util/dom.js';

const ROW_H = 84;
const LABEL_H = 60;

/**
 * @typedef {object} PopularSection
 * @property {string} label
 * @property {{ track: any, count?: number }[]} rows
 */

/**
 * @param {{ top: number, height: number, onPlay: (track: any) => void }} options
 */
export function createPopularList({ top, height, onPlay }) {
  const el = h('div', 'pop', null);
  el.style.top = top + 'px';
  el.style.height = height + 'px';
  const track = h('div', 'pop-track', el);
  /** @type {{ el: any, track: any, y: number }[]} */
  let entries = [];
  let index = 0;

  function render() {
    entries.forEach((e, i) => toggleClass(e.el, 'focus', i === index));
    const y = entries[index] ? entries[index].y : 0;
    setTransform(track, 'translateY(' + -Math.max(0, y - ROW_H) + 'px)');
  }

  return {
    el,
    get index() {
      return index;
    },
    get count() {
      return entries.length;
    },
    /** @param {PopularSection[]} sections  Sections with no rows are left out. */
    setSections(sections) {
      track.innerHTML = '';
      entries = [];
      let y = 0;
      for (const section of sections) {
        if (!section.rows.length) continue;
        const label = h('div', 'pop-label', track);
        setText(label, section.label);
        setTransform(label, 'translateY(' + y + 'px)');
        y += LABEL_H;
        for (const { track: t, count } of section.rows) {
          const row = h('div', 'pop-row', track);
          setTransform(row, 'translateY(' + y + 'px)');
          setText(h('span', 'pop-title', row), t.title);
          setText(h('span', 'pop-count', row), count);
          setText(h('span', 'pop-album', row), t.parentTitle);
          setText(h('span', 'pop-year', row), t.parentYear);
          entries.push({ el: row, track: t, y });
          y += ROW_H;
        }
      }
      index = 0;
      render();
    },
    /** Moves the focus one entry; false at either end. */
    move(dy) {
      const next = index + dy;
      if (next < 0 || next >= entries.length) return false;
      index = next;
      render();
      return true;
    },
    select() {
      if (entries[index]) onPlay(entries[index].track);
    },
  };
}
