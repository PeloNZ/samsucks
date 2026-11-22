// Account, server and diagnostics.
import { h, toggleClass } from '../util/dom.js';
import { session, signOut } from '../session.js';
import { connection } from '../connection.js';
import { setHud, hudEnabled } from '../ui/hud.js';
import * as router from '../router.js';
import { ServerPicker } from '../ui/server-picker.js';
import { error } from '../util/log.js';
import { useAmbience, setLegacyGradients, legacyGradients } from '../ui/backdrop.js';

export function SettingsScreen() {
  const el = h('div', 'screen settings');
  const ambience = useAmbience();
  h('h1', 'settings-title', el).textContent = 'Settings';
  buildChip();
  const list = h('div', 'settings-list', el);
  const foot = h('div', 'settings-foot', el);
  foot.textContent =
    'SamSUCKS ' +
    __VERSION__ +
    (__DEV__ ? ' (dev)' : '') +
    ' · ' +
    (session.server ? session.server.uri.replace(/X-Plex-Token=.*/, '') : '');

  let index = 0;
  let items = [];

  // Who is watching now. Not a row: it never takes focus. An account with no Home users has no
  // Home user, so it shows the account name and no "Restricted" tag.
  function buildChip() {
    if (!session.user) return;
    const chip = h('div', 'who-chip', el);
    const disc = h('div', 'who-avatar user-c2', chip);
    h('span', 'who-letter', disc).textContent = (session.user.title || '?').charAt(0).toUpperCase();
    const text = h('div', 'who-text', chip);
    h('div', 'who-name', text).textContent = session.user.title;
    h('div', 'who-sub', text).textContent = 'Watching now' + (session.restricted ? ' · Restricted' : '');
  }

  function build() {
    list.innerHTML = '';
    items = [
      // Only an account with Home users has anyone to switch to.
      ...(session.userId === null ? [] : [{ label: 'Switch user', value: '', run: switchUser }]),
      { label: 'Server', value: session.server ? session.server.name : '—', run: switchServer },
      { label: 'Signed in as', value: session.user ? session.user.title : '—', run: doSignOut, action: 'Sign out' },
      {
        label: 'Performance overlay',
        value: hudEnabled() ? 'On' : 'Off',
        run: () => {
          setHud(!hudEnabled());
          build();
        },
      },
      // For before/after recordings: brings back the full-screen gradients that took ~2s per repaint.
      {
        label: 'Demo: original slow renderer',
        value: legacyGradients() ? 'On' : 'Off',
        run: () => {
          setLegacyGradients(!legacyGradients());
          build();
        },
      },
    ];
    items.forEach(it => {
      it.el = h('div', 'setting', list);
      h('span', 'setting-label', it.el).textContent = it.label;
      h('span', 'setting-value', it.el).textContent = it.value + (it.action ? '  ·  ' + it.action : '');
    });
    render();
  }

  function render() {
    items.forEach((it, i) => toggleClass(it.el, 'focus', i === index));
  }

  let switching = null;

  function switchServer() {
    const token = session.token;
    if (switching) switching.cancel();
    switching = connection.chooseServer(token, s => {
      if (s.kind === 'done') restart();
      else if (s.kind === 'failed' || s.kind === 'no-servers') error('server switch', s.kind, s.message || '');
      else if (s.kind === 'pick') {
        let picking = null;
        const picker = ServerPicker({
          servers: s.servers,
          onPick: resource => {
            if (picking) picking.cancel();
            picking = connection.connectTo(token, resource, st => (st.kind === 'done' ? restart() : picker.setStatus(st)));
          },
          onDestroy: () => picking && picking.cancel(),
        });
        router.push(picker);
      }
    });
  }

  // app.js opens the user screen: it knows where Home and Login are.
  function switchUser() {
    window.dispatchEvent(new Event('samsucks:switch-user'));
  }

  function doSignOut() {
    signOut();
    restart();
  }

  function restart() {
    // Rebuild from scratch: app.js decides between login and home.
    window.dispatchEvent(new Event('samsucks:restart'));
  }

  build();

  return {
    el,
    name: 'settings',
    ambience,
    onKey(action) {
      if (action === 'up') {
        index = Math.max(0, index - 1);
        render();
        return true;
      }
      if (action === 'down') {
        index = Math.min(items.length - 1, index + 1);
        render();
        return true;
      }
      if (action === 'enter') {
        items[index].run();
        return true;
      }
      return false;
    },
  };
}
