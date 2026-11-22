// "Who is watching?": the Home users in one row. Enter on a user switches to it.
import { h, setText, toggleClass } from '../util/dom.js';
import { useAmbience } from '../ui/backdrop.js';
import { ServerPicker, statusText } from '../ui/server-picker.js';
import { PinPad } from '../ui/pin-pad.js';

const LOCK =
  '<svg viewBox="0 0 24 24" fill="none" stroke="#fff7e6" stroke-width="2" stroke-linecap="round">' +
  '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';

/**
 * @param {{ connection: ReturnType<typeof import('../connection.js').createConnection>, onDone: () => void, onSignOut: () => void, canGoBack?: boolean, openPicker: (picker: any) => void }} options
 *   onDone runs when the switch reaches 'done'. onSignOut runs when plex.tv rejects the account token.
 *   openPicker shows the server list screen (several servers after a switch).
 *   canGoBack: Back on the list leaves the screen (opened from Settings). At launch it does nothing.
 */
export function UsersScreen({ connection, onDone, onSignOut, canGoBack = false, openPicker }) {
  const el = h('div', 'screen users');
  const FLAT = '0b0d12'; // one colour in all four corners: a flat background
  const ambience = useAmbience({ topLeft: FLAT, topRight: FLAT, bottomLeft: FLAT, bottomRight: FLAT });
  h('h1', 'users-title', el).textContent = 'Who is watching?';
  const row = h('div', 'users-row', el);
  const status = h('div', 'users-status', el);
  const pad = PinPad({ onSubmit: pin => startSwitch(users[index], pin) });
  el.appendChild(pad.el);
  let padOpen = false;
  /** @type {HTMLElement[]} */
  let tiles = [];
  let users = [];
  let index = 0;
  /** @type {{ cancel(): void } | null} */
  let flow = null;

  let dead = false;

  function showPicker(s) {
    let picking = null;
    const picker = ServerPicker({
      servers: s.servers,
      onPick(resource) {
        if (picking) picking.cancel();
        picking = s.choose(resource, st => (st.kind === 'done' ? onDone() : picker.setStatus(st)));
      },
      onDestroy: () => picking && picking.cancel(),
    });
    openPicker(picker);
  }

  function onStatus(s) {
    if (dead) return;
    if (s.kind === 'failed' && s.route === 'login') return onSignOut();
    // The user token was rejected or the user left the Plex Home: load the list again.
    if (s.kind === 'failed' && s.route === 'users') {
      pad.close();
      padOpen = false;
      return load();
    }
    if (!padOpen) setText(status, statusText(s));
    else if (s.kind === 'wrong-pin') pad.reset('Wrong PIN. Try again.', true);
    else if (s.kind === 'failed') pad.reset(s.message, false);
    else if (s.kind === 'no-servers' || s.kind === 'pick') pad.reset(statusText(s), false);
    else pad.show(statusText(s));
    if (s.kind === 'pick') showPicker(s);
    else if (s.kind === 'done') onDone();
  }

  function startSwitch(user, pin) {
    if (flow) flow.cancel();
    flow = connection.switchUser(user, pin, onStatus);
  }

  function render() {
    tiles.forEach((t, i) => toggleClass(t, 'focus', i === index));
  }

  function show(list) {
    tiles.forEach(t => row.removeChild(t));
    index = 0;
    users = list;
    tiles = users.map((u, i) => {
      const tile = h('div', 'user', row);
      h('div', 'user-ring', tile); // before the avatar, so the lock badge draws over the ring
      const avatar = h('div', 'user-avatar user-c' + (i % 4), tile);
      h('span', 'user-letter', avatar).textContent = (u.title || '?').charAt(0).toUpperCase();
      if (u.protected) h('span', 'user-lock', avatar).innerHTML = LOCK;
      h('div', 'user-name', tile).textContent = u.title;
      if (u.restricted) h('div', 'user-tag', tile).textContent = 'Restricted';
      return tile;
    });
    render();
  }

  /** @type {(() => void) | null} */
  let retry = null;

  function startAccount() {
    flow = connection.useAccount(s => {
      retry = s.kind === 'failed' ? startAccount : null;
      onStatus(s);
    });
  }

  // No timer retries a failed list: plex.tv rate limits repeated calls. Enter asks again.
  function load() {
    retry = null;
    setText(status, '');
    connection.listUsers().then(
      list => {
        if (dead) return;
        if (list) show(list);
        else startAccount();
      },
      e => {
        if (dead) return;
        if (e.route === 'login') return onSignOut();
        retry = load;
        setText(status, statusText({ kind: 'failed', message: e.status === 429 ? 'plex.tv is busy.' : "Can't reach plex.tv." }));
      },
    );
  }

  load();

  return {
    el,
    name: 'users',
    ambience,
    onKey(action) {
      if (padOpen) {
        if (action === 'back') {
          if (flow) flow.cancel();
          pad.close();
          padOpen = false;
        } else pad.onKey(action);
        return true;
      }
      if (action === 'left' || action === 'right') {
        index = Math.max(0, Math.min(tiles.length - 1, index + (action === 'right' ? 1 : -1)));
        render();
        return true;
      }
      if (action === 'back') return !canGoBack; // at launch there is nothing to go back to
      if (action === 'enter') {
        if (retry) {
          retry();
          return true;
        }
        const user = users[index];
        if (!user) return true;
        if (user.protected) {
          pad.open(user, index);
          padOpen = true;
        } else startSwitch(user);
        return true;
      }
      return false;
    },
    destroy() {
      dead = true;
      if (flow) flow.cancel();
    },
  };
}
