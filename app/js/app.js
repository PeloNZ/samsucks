// Boot: restore the account token and show the user screen; with no token, sign in.
import * as router from './router.js';
import { deviceInfo, isTizen, registerKeys } from './platform/tizen.js';
import { registry } from './features/index.js';
import { session, signOut } from './session.js';
import { connection } from './connection.js';
import { createLaunch } from './launch.js';
import { LoginScreen } from './screens/login.js';
import { initHud } from './ui/hud.js';
import { initInput } from './input.js';
import { initClient } from './plex/client.js';
import { initLog, log } from './util/log.js';
import * as nav from './nav.js';
import * as store from './util/store.js';
import { initMusic, music } from './music/session.js';
import { createChip } from './ui/chip.js';
import { realTimers } from './util/timers.js';
import { createMusicKeys } from './music/keys.js';
import { createAudioPlayer } from './platform/player.js';
import { musicDirectPlay } from './platform/capabilities.js';

const musicKeys = createMusicKeys(music, router.top);

function goLogin() {
  router.reset(LoginScreen({ onDone: () => launch.afterSignIn() }));
}

// From Settings the user screen opens over it; nav.openHome then resets the whole stack.
function goUsers(options) {
  nav.showUsers(
    nav.openHome,
    () => {
      signOut();
      goLogin();
    },
    options,
  );
}

const launch = createLaunch({ session, connection, signOut, go: { home: nav.openHome, users: () => goUsers(), login: goLogin } });

// The UI is laid out for the TV's fixed 1920×1080 viewport. In a desktop
// browser, zoom it to fit the window and center it. zoom (not a transform)
// re-renders text and images at the window's real resolution.
function fitWindow() {
  const root = document.documentElement;
  const s = Math.min(innerWidth / 1920, innerHeight / 1080);
  root.style.position = 'relative'; // so the margins below move #app too
  root.style.zoom = String(s);
  root.style.marginLeft = Math.max(0, (innerWidth - 1920 * s) / 2 / s) + 'px';
  root.style.marginTop = Math.max(0, (innerHeight - 1080 * s) / 2 / s) + 'px';
}

function start() {
  // A release build installed over a dev build must not inherit its LAN shortcut.
  if (!__DEV__ && session.token === 'lan-dev') {
    signOut();
    store.set('hud', undefined);
  }
  if (__DEV__ && __DEV_PLEX_URL__ && !session.accountToken) {
    // Dev shortcut for servers that allow unauthenticated LAN access.
    store.set('token', 'lan-dev');
    store.set('user', { title: 'LAN (dev)' });
    store.set('server', { uri: __DEV_PLEX_URL__, token: '', name: 'Plex (LAN dev)', id: 'lan-dev' });
    location.reload();
    return;
  }
  launch.start();
}

// Order matters: logging first, the client ID before any request, the session
// before any screen reads it, and keys only after the router set its handler.
export function boot() {
  initLog();
  initClient({ store, device: deviceInfo() });
  connection.restore();
  initMusic({
    getServer: () => session.server,
    getUserId: () => session.userId,
    store,
    createAudio: createAudioPlayer,
    doc: document,
    timers: realTimers,
    canPlay: item => musicDirectPlay(item.Media && item.Media[0], isTizen()),
  });
  registerKeys(registry.keys);
  // The chip takes Up that no screen took, and every key while it has focus (after the music keys).
  const chip = createChip({ music, topName: () => (router.top() && router.top().name) || '', open: nav.openMusic, doc: document });
  router.onTopChange(chip.refresh);
  router.init(
    document.getElementById('app'),
    action => registry.onKey(action) || musicKeys.onUnhandled(action) || chip.takeUp(action),
    action => musicKeys.onKey(action) || chip.onKey(action),
  );
  initInput({ document });
  if (__DEV__) window.__ss = { router, session, nav, music };
  log('boot', __VERSION__, navigator.userAgent);
  if (!isTizen()) {
    fitWindow();
    window.addEventListener('resize', fitWindow);
  }
  initHud(() => (router.top() && router.top().name) || '');
  window.addEventListener('samsucks:restart', start);
  window.addEventListener('samsucks:switch-user', () => goUsers({ fromSettings: true }));
  // Dev builds only. esbuild folds __DEV__ to false in release, so the bundle holds no js/dev/ code.
  if (__DEV__ && __DEV_HOST__) import('./dev/remote.js').then(m => m.startDevRemote());
  start();
  const splash = document.getElementById('splash');
  setTimeout(() => {
    splash.classList.add('gone');
    setTimeout(() => splash.parentNode && splash.parentNode.removeChild(splash), 400);
  }, 500);
}
