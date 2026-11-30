// The Popular tab's content: labelled lists of track rows, scrolled by transform. A focusable entry is a track row.
import { h, setText, setTransform, toggleClass } from '../util/dom.js';
import { createTile, fillTile } from './tile.js';

const ROW_H = 84;
const LABEL_H = 60;
const CARD_H = 310; // a square tile and its caption

/**
 * @typedef {object} PopularSection
 * @property {string} label
 * @property {{ track: any, count?: number }[]} [rows]  Track rows.
 * @property {any} [album]  An album shown as one card.
 */

/**
 * @param {{ top: number, height: number, onPlay: (track: any) => void, onOpen: (album: any) => void }} options
 */
export function createPopularList({ top, height, onPlay, onOpen }) {
  const el = h('div', 'pop', null);
  el.style.top = top + 'px';
  el.style.height = height + 'px';
  const track = h('div', 'pop-track', el);
  /** @type {{ el: any, track?: any, album?: any, y: number }[]} */
  let entries = [];
  let index = 0;
  let total = 0;
  let active = false;

  function render() {
    entries.forEach((e, i) => toggleClass(e.el, 'focus', active && i === index));
    const y = entries[index] ? entries[index].y : 0;
    setTransform(track, 'translateY(' + -Math.min(Math.max(0, y - ROW_H), Math.max(0, total - height)) + 'px)');
  }

  return {
    el,
    get index() {
      return index;
    },
    get count() {
      return entries.length;
    },
    /** @param {PopularSection[]} sections  Sections with no rows and no album are left out. The focus stays on its entry number. */
    setSections(sections) {
      track.innerHTML = '';
      entries = [];
      let y = 0;
      for (const section of sections) {
        if (!section.album && !(section.rows && section.rows.length)) continue;
        const label = h('div', 'pop-label', track);
        setText(label, section.label);
        setTransform(label, 'translateY(' + y + 'px)');
        y += LABEL_H;
        if (section.album) {
          const tile = createTile('square', { caption: true });
          fillTile(tile, section.album);
          const card = h('div', 'pop-card', track);
          card.appendChild(tile.el);
          setTransform(card, 'translateY(' + y + 'px)');
          entries.push({ el: card, album: section.album, y });
          y += CARD_H;
        }
        for (const { track: t, count } of section.rows || []) {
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
      total = y;
      index = Math.max(0, Math.min(index, entries.length - 1));
      render();
    },
    /** Shows the focus mark while the list has the focus. */
    setActive(on) {
      active = on;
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
      const entry = entries[index];
      if (!entry) return;
      if (entry.album) onOpen(entry.album);
      else onPlay(entry.track);
    },
  };
}
