// The PIN pad of the user screen: avatar and name on the left; dots, a message line and a 3x4 key grid on the right.
import { h, setText, toggleClass } from '../util/dom.js';

const COLS = 3;
const DELETE = 'delete';
// Row by row; null is the empty cell.
const CELLS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', null, '0', DELETE];
const BACKSPACE =
  '<svg viewBox="0 0 24 24" fill="none" stroke="#fff7e6" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
  '<path d="M9 5h11a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H9l-6-7 6-7z"/><path d="m13 10 4 4m0-4-4 4"/></svg>';

/**
 * The pad owns its DOM: it builds every node once and never adds one later.
 * @param {{ onSubmit: (pin: string) => void }} options  onSubmit runs once, on the fourth digit.
 */
export function PinPad({ onSubmit }) {
  const el = h('div', 'pin');
  const who = h('div', 'pin-who', el);
  const avatar = h('div', 'user-avatar', who);
  const letter = h('span', 'user-letter', avatar);
  const name = h('div', 'pin-name', who);
  const entry = h('div', 'pin-entry', el);
  const dotRow = h('div', 'pin-dots', entry);
  const dots = [0, 1, 2, 3].map(() => h('div', 'pin-dot', dotRow));
  const grid = h('div', 'pin-grid', entry);
  const keys = CELLS.map(cell => {
    if (cell === null) return null;
    const key = h('div', 'pin-key', grid);
    if (cell === DELETE) key.innerHTML = BACKSPACE;
    else key.textContent = cell;
    return key;
  });
  let focus = 0;
  void dots;

  function render() {
    keys.forEach((k, i) => k && toggleClass(k, 'focus', i === focus));
  }

  function move(action) {
    const step = { left: -1, right: 1, up: -COLS, down: COLS }[action];
    const to = focus + step;
    const sameRow = Math.floor(to / COLS) === Math.floor(focus / COLS);
    if (to < 0 || to >= CELLS.length || (step % COLS !== 0 && !sameRow) || CELLS[to] === null) return;
    focus = to;
    render();
  }

  return {
    el,
    /** @param {{ title: string }} user @param {number} colour */
    open(user, colour) {
      avatar.className = 'user-avatar user-c' + (colour % 4);
      setText(letter, (user.title || '?').charAt(0).toUpperCase());
      setText(name, user.title);
      focus = 0;
      render();
      el.classList.add('open');
    },
    close() {
      el.classList.remove('open');
    },
    /** @param {string} action */
    onKey(action) {
      if (action === 'left' || action === 'right' || action === 'up' || action === 'down') move(action);
      return true;
    },
  };
}
