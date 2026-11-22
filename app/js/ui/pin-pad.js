// The PIN pad of the user screen: avatar and name on the left; dots, a message line and a 3x4 key grid on the right.
import { h, setText, toggleClass } from '../util/dom.js';

const COLS = 3;
const PIN_LENGTH = 4;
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
  h('div', 'pin-hint', who).textContent = 'Enter your PIN';
  const entry = h('div', 'pin-entry', el);
  const dotRow = h('div', 'pin-dots', entry);
  const dots = Array.from({ length: PIN_LENGTH }, () => h('div', 'pin-dot', dotRow));
  const message = h('div', 'pin-msg', entry);
  const grid = h('div', 'pin-grid', entry);
  const keys = CELLS.map(cell => {
    if (cell === null) {
      h('div', 'pin-gap', grid); // keeps 0 and delete in their columns
      return null;
    }
    const key = h('div', 'pin-key', grid);
    if (cell === DELETE) key.innerHTML = BACKSPACE;
    else key.textContent = cell;
    return key;
  });
  let focus = 0;
  let digits = '';
  let submitting = false;

  function render() {
    dots.forEach((d, i) => toggleClass(d, 'filled', i < digits.length));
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

  function say(text, bad) {
    setText(message, text);
    toggleClass(message, 'bad', bad);
  }

  /** @param {string} cell  A digit or DELETE. */
  function enter(cell) {
    if (submitting) return;
    say('', false);
    if (cell === DELETE) digits = digits.slice(0, -1);
    else digits += cell;
    render();
    if (digits.length === PIN_LENGTH) {
      submitting = true;
      onSubmit(digits);
    }
  }

  return {
    el,
    /** @param {{ title: string }} user @param {number} colour */
    open(user, colour) {
      avatar.className = 'user-avatar user-c' + (colour % 4);
      setText(letter, (user.title || '?').charAt(0).toUpperCase());
      setText(name, user.title);
      focus = 0;
      digits = '';
      submitting = false;
      say('', false);
      render();
      el.classList.add('open');
    },
    /** Shows progress text while a submitted PIN is checked. */
    show(text) {
      say(text, false);
    },
    /** The PIN did not work: clear the dots and let the viewer type again. */
    reset(text, bad) {
      digits = '';
      submitting = false;
      say(text, bad);
      render();
    },
    close() {
      el.classList.remove('open');
    },
    /** @param {string} action */
    onKey(action) {
      if (action === 'enter') enter(CELLS[focus]);
      else if (/^digit\d$/.test(action)) enter(action.slice(5));
      else if (action === 'left' || action === 'right' || action === 'up' || action === 'down') move(action);
      return true;
    },
  };
}
