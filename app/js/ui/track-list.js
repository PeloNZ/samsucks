// The pooled track list of the album and playlist pages: a fixed set of rows refilled as the list scrolls. The focused row sits fourth from the top once the list scrolls.
import { h, setStyle, setText, setTransform, toggleClass } from '../util/dom.js';
import { clock } from '../util/format.js';
import { createPool } from './pool.js';

const ROW_H = 64;
const LIST_H = 576; // nine rows
const POOL = LIST_H / ROW_H + 2;
const CREDITS = 'Artists ›'; // the button on a row with a credit

/**
 * @param {HTMLElement} parent
 * @param {object} deps
 * @param {(track: any, i: number) => string | number} deps.number  The number column of the track at position `i`.
 * @param {(track: any) => string} deps.credit  The artist column; empty for none.
 * @param {(track: any) => boolean} deps.isPlaying
 * @param {boolean} [deps.withButtons]  A row with a credit has an Artists button that Right reaches.
 */
export function createTrackList(parent, { number, credit, isPlaying, withButtons = false }) {
  const el = h('div', 'track-list', parent);
  el.style.height = LIST_H + 'px';
  const track = h('div', 'track-track', el);
  const rows = [];
  for (let i = 0; i < POOL; i++) {
    const row = h('div', 'track-row', track);
    rows.push({
      el: row,
      index: -1,
      num: h('span', 'track-num', row),
      title: h('span', 'track-title', row),
      credit: h('span', 'track-artist', row),
      time: h('span', 'track-time', row),
      button: withButtons ? h('span', 'track-artists', row) : null,
    });
    setStyle(row, 'visibility', 'hidden');
  }
  /** @type {any[]} */
  let tracks = [];
  let focus = 0; // focused track
  let onButton = false; // focus is on the Artists button of the focused track
  let active = false; // the list has focus

  function fill(slot, i) {
    const row = rows[slot];
    const t = tracks[i];
    row.index = i;
    toggleClass(row.el, 'playing', isPlaying(t));
    setStyle(row.el, 'visibility', '');
    setTransform(row.el, 'translateY(' + i * ROW_H + 'px)');
    setText(row.num, number(t, i));
    setText(row.title, t.title);
    const text = credit(t);
    setText(row.credit, text);
    setText(row.time, clock(t.duration || 0));
    if (row.button) setText(row.button, text ? CREDITS : '');
  }

  const pool = createPool(POOL, {
    onAssign: fill,
    onHide: slot => {
      rows[slot].index = -1;
      setStyle(rows[slot].el, 'visibility', 'hidden');
    },
  });

  function render() {
    const first = Math.max(0, Math.min(focus - 3, tracks.length - (POOL - 2)));
    pool.show(first, Math.min(tracks.length, first + POOL));
    setTransform(track, 'translateY(' + -first * ROW_H + 'px)');
    for (const row of rows) {
      toggleClass(row.el, 'focus', active && row.index === focus);
      if (row.button) toggleClass(row.button, 'focus', active && onButton && row.index === focus);
    }
  }

  return {
    el,
    get count() {
      return tracks.length;
    },
    /** The focused track. */
    get current() {
      return tracks[focus];
    },
    /** True when the focus is on the Artists button of the focused track. */
    get onButton() {
      return onButton;
    },
    /** Shows these tracks from the first, and takes the Artists button focus back. */
    setTracks(list) {
      tracks = list;
      focus = 0;
      onButton = false;
      pool.invalidate();
      render();
    },
    /** Gives the list the focus mark (true) or takes it back (false). */
    setActive(on) {
      active = on;
      render();
    },
    /** Moves focus to the previous track. False at the first track. */
    up() {
      if (focus === 0) return false;
      focus--;
      render();
      return true;
    },
    /** Moves focus to the next track. False, with the focus kept, on the last. */
    down() {
      if (focus >= tracks.length - 1) return false;
      focus++;
      render();
      return true;
    },
    /** Moves focus from the focused track to its Artists button. False without buttons, without a credit, or when the button has focus. */
    toButton() {
      if (!withButtons || onButton || !tracks[focus] || !credit(tracks[focus])) return false;
      onButton = true;
      render();
      return true;
    },
    /** Takes the focus back from the Artists button to its track. */
    fromButton() {
      onButton = false;
      render();
    },
    /** Marks the playing track's row. */
    markPlaying() {
      for (const row of rows) toggleClass(row.el, 'playing', row.index >= 0 && isPlaying(tracks[row.index]));
    },
  };
}
