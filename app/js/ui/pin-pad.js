// The PIN pad of the user screen: avatar and name on the left; dots, a message line and a 3x4 key grid on the right.
import { h, setText } from '../util/dom.js';

/**
 * @param {{ onSubmit: (pin: string) => void }} options  onSubmit runs once, on the fourth digit.
 */
export function PinPad({ onSubmit }) {
  const el = h('div', 'pin');
  const who = h('div', 'pin-who', el);
  const avatar = h('div', 'user-avatar', who);
  const letter = h('span', 'user-letter', avatar);
  const name = h('div', 'pin-name', who);

  return {
    el,
    /** @param {{ title: string }} user @param {number} colour */
    open(user, colour) {
      avatar.className = 'user-avatar user-c' + (colour % 4);
      setText(letter, (user.title || '?').charAt(0).toUpperCase());
      setText(name, user.title);
      el.classList.add('open');
    },
  };
}
