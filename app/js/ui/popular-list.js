// The Popular tab's content: labelled lists of track rows and one album card, scrolled by transform.
// Track rows are pooled: a fixed set of row elements is refilled as the list scrolls. A label or the card is one element.
import { h, setStyle, setText, setTransform, toggleClass } from '../util/dom.js';
import { createPool } from './pool.js';
import { createTile, fillTile, markTile } from './tile.js';

const ROW_H = 84;
const LABEL_H = 60;
const CARD_H = 310; // a square tile and its caption
const POOL = 9; // the view shows at most 6 rows and a part; one more above and below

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
  const statics = h('div', 'pop-statics', track);
  const slots = [];
  for (let i = 0; i < POOL; i++) {
    const row = h('div', 'pop-row', track);
    setStyle(row, 'visibility', 'hidden');
    slots.push({
      el: row,
      index: -1,
      title: h('span', 'pop-title', row),
      count: h('span', 'pop-count', row),
      album: h('span', 'pop-album', row),
      year: h('span', 'pop-year', row),
    });
  }
  /** Focus stops, top to bottom: a track row has `row` (its number among the rows); the card has `album`. */
  /** @type {{ y: number, row?: number, album?: any, el?: any }[]} */
  let entries = [];
  /** @type {{ y: number, track: any, count?: number }[]} */
  let rowList = [];
  let index = 0;
  let total = 0;
  let active = false;
  /** The album card's tile, or null. */
  let cardTile = null;

  const pool = createPool(POOL, {
    onAssign(slot, i) {
      const s = slots[slot];
      const r = rowList[i];
      s.index = i;
      setStyle(s.el, 'visibility', '');
      setTransform(s.el, 'translateY(' + r.y + 'px)');
      setText(s.title, r.track.title);
      setText(s.count, r.count);
      setText(s.album, r.track.parentTitle);
      setText(s.year, r.track.parentYear);
    },
    onHide(slot) {
      slots[slot].index = -1;
      setStyle(slots[slot].el, 'visibility', 'hidden');
    },
  });

  function render() {
    const y = entries[index] ? entries[index].y : 0;
    const scroll = Math.min(Math.max(0, y - ROW_H), Math.max(0, total - height));
    let first = 0;
    while (first < rowList.length - 1 && rowList[first].y + ROW_H <= scroll - ROW_H) first++;
    pool.show(first, Math.min(rowList.length, first + POOL));
    const focused = entries[index];
    for (const s of slots) toggleClass(s.el, 'focus', active && !!focused && focused.row === s.index && s.index >= 0);
    for (const e of entries) if (e.el) toggleClass(e.el, 'focus', active && e === focused);
    setTransform(track, 'translateY(' + -scroll + 'px)');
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
      statics.innerHTML = '';
      cardTile = null;
      entries = [];
      rowList = [];
      let y = 0;
      for (const section of sections) {
        if (!section.album && !(section.rows && section.rows.length)) continue;
        const label = h('div', 'pop-label', statics);
        setText(label, section.label);
        setTransform(label, 'translateY(' + y + 'px)');
        y += LABEL_H;
        if (section.album) {
          const tile = createTile('square', { caption: true });
          fillTile(tile, section.album);
          cardTile = tile;
          const card = h('div', 'pop-card', statics);
          card.appendChild(tile.el);
          setTransform(card, 'translateY(' + y + 'px)');
          entries.push({ y, album: section.album, el: card });
          y += CARD_H;
        }
        for (const { track: t, count } of section.rows || []) {
          entries.push({ y, row: rowList.length });
          rowList.push({ y, track: t, count });
          y += ROW_H;
        }
      }
      total = y;
      index = Math.max(0, Math.min(index, entries.length - 1));
      pool.invalidate();
      render();
    },
    /** Shows or hides the playing album's mark on the card; the owner calls it when the music session changes. */
    markPlaying() {
      if (cardTile) markTile(cardTile);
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
      else onPlay(rowList[entry.row].track);
    },
  };
}
