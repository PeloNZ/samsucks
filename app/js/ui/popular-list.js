// The Popular tab's content: a list of track rows, scrolled by transform. A focusable entry is a track row.
import { h, setText, setTransform, toggleClass } from '../util/dom.js';

const ROW_H = 84;

/**
 * @param {{ top: number, height: number, onPlay: (track: any) => void }} options
 */
export function createPopularList({ top, height, onPlay }) {
  const el = h('div', 'pop', null);
  el.style.top = top + 'px';
  el.style.height = height + 'px';
  const track = h('div', 'pop-track', el);
  let rows = [];
  let tracks = [];
  let index = 0;

  function render() {
    rows.forEach((row, i) => toggleClass(row, 'focus', i === index));
    setTransform(track, 'translateY(' + -Math.max(0, (index - 1) * ROW_H) + 'px)');
  }

  return {
    el,
    get index() {
      return index;
    },
    get count() {
      return tracks.length;
    },
    /** @param {any[]} list */
    setTracks(list) {
      tracks = list;
      rows = list.map((t, i) => {
        const row = h('div', 'pop-row', track);
        setTransform(row, 'translateY(' + i * ROW_H + 'px)');
        setText(h('span', 'pop-title', row), t.title);
        setText(h('span', 'pop-album', row), t.parentTitle);
        setText(h('span', 'pop-year', row), t.parentYear);
        return row;
      });
      index = 0;
      render();
    },
    /** Moves the focus one entry; false at either end. */
    move(dy) {
      const next = index + dy;
      if (next < 0 || next >= tracks.length) return false;
      index = next;
      render();
      return true;
    },
    select() {
      if (tracks[index]) onPlay(tracks[index]);
    },
  };
}
