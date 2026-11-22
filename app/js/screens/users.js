// "Who is watching?": the Home users in one row. Enter on a user switches to it.
import { h, toggleClass } from '../util/dom.js';
import { useAmbience } from '../ui/backdrop.js';

const LOCK =
  '<svg viewBox="0 0 24 24" fill="none" stroke="#fff7e6" stroke-width="2" stroke-linecap="round">' +
  '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';

/**
 * @param {{ connection: ReturnType<typeof import('../connection.js').createConnection>, onDone: () => void }} options
 *   onDone runs when the switch reaches 'done'.
 */
export function UsersScreen({ connection, onDone }) {
  const el = h('div', 'screen users');
  const ambience = useAmbience();
  h('h1', 'users-title', el).textContent = 'Who is watching?';
  const row = h('div', 'users-row', el);
  /** @type {HTMLElement[]} */
  let tiles = [];
  let index = 0;

  function render() {
    tiles.forEach((t, i) => toggleClass(t, 'focus', i === index));
  }

  function show(users) {
    tiles = users.map((u, i) => {
      const tile = h('div', 'user', row);
      const avatar = h('div', 'user-avatar user-c' + (i % 4), tile);
      h('span', 'user-letter', avatar).textContent = (u.title || '?').charAt(0).toUpperCase();
      if (u.protected) h('span', 'user-lock', avatar).innerHTML = LOCK;
      h('div', 'user-ring', tile);
      h('div', 'user-name', tile).textContent = u.title;
      if (u.restricted) h('div', 'user-tag', tile).textContent = 'Restricted';
      return tile;
    });
    render();
  }

  connection.listUsers().then(show);

  return {
    el,
    name: 'users',
    ambience,
    onKey(action) {
      if (action === 'left' || action === 'right') {
        index = Math.max(0, Math.min(tiles.length - 1, index + (action === 'right' ? 1 : -1)));
        render();
        return true;
      }
      return false;
    },
  };
}
