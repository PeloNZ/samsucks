// Server list screen and the text for each connection status. Pure UI: the caller connects.
import { h, setText } from '../util/dom.js';
import { useAmbience } from './backdrop.js';

/**
 * Text for a connection status. Empty when the screen shows something else (code, pick, done).
 * @param {import('../connection.js').Status} status
 */
export function statusText(status) {
  switch (status.kind) {
    case 'plex-unreachable':
      return "Can't reach plex.tv. Retrying…";
    case 'finding-servers':
      return 'Finding your servers…';
    case 'switching':
      return 'Switching to ' + status.name + '…';
    case 'connecting':
      return 'Connecting to ' + status.name + '…';
    case 'no-servers':
      return 'No Plex Media Servers on this account.';
    case 'failed':
      return status.message + ' Press OK to retry.';
    default:
      return '';
  }
}

/**
 * @param {{ servers: any[], onPick: (resource: any) => void, onDestroy?: () => void }} options
 *   onDestroy runs when the router removes the screen.
 */
export function ServerPicker({ servers, onPick, onDestroy }) {
  const el = h('div', 'screen picker');
  const ambience = useAmbience();
  h('h1', 'picker-title', el).textContent = 'Choose a server';
  const list = h('div', 'picker-list', el);
  const statusEl = h('div', 'login-status', el);
  const buttons = servers.map(s => {
    const b = h('div', 'btn btn-wide', list);
    h('span', '', b).textContent = s.name;
    h('small', '', b).textContent = s.owned ? 'Your server' : 'Shared by ' + (s.sourceTitle || 'a friend');
    return b;
  });
  let index = 0;
  const render = () => buttons.forEach((b, i) => b.classList.toggle('focus', i === index));
  render();

  return {
    el,
    name: 'picker',
    ambience,
    /** @param {import('../connection.js').Status} s */
    setStatus(s) {
      setText(statusEl, statusText(s));
    },
    onKey(action) {
      if (action === 'up' || action === 'down') {
        index = Math.max(0, Math.min(servers.length - 1, index + (action === 'down' ? 1 : -1)));
        render();
        return true;
      }
      if (action === 'enter') {
        onPick(servers[index]);
        return true;
      }
      return false;
    },
    destroy() {
      if (onDestroy) onDestroy();
    },
  };
}
