// Boot: restore the account token and show the user screen; with no token, sign in.
import * as router from './router.js';
import { deviceInfo, isTizen, registerKeys } from './platform/tizen.js';
import { session, signOut } from './session.js';
import { connection } from './connection.js';
import { HomeScreen } from './screens/home.js';
import { LoginScreen } from './screens/login.js';
import { initHud } from './ui/hud.js';
import { initInput } from './input.js';
import { initClient } from './plex/client.js';
import { initLog, log, warn } from './util/log.js';
import * as nav from './nav.js';
import * as store from './util/store.js';

function goHome() {
  router.reset(HomeScreen());
}

function goUsers() {
  nav.showUsers(goHome);
}

function goLogin() {
  router.reset(LoginScreen({ onDone: goHome }));
}

async function verify() {
  // Home already painted from cache; make sure the saved connection still works.
  try {
    await session.server.get('/identity');
  } catch (e) {
    if (e.status === 401) {
      signOut();
      goLogin();
      return;
    }
    warn('saved server unreachable, re-resolving', e.message);
    try {
      await connection.reconnect();
      goHome();
    } catch (err) {
      if (err.status === 401) {
        signOut();
        goLogin();
      }
    }
  }
}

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
  if (session.token && session.server) {
    // Only the dev LAN shortcut restores a user and a server: it has no Home.
    goHome();
    verify();
  } else if (session.accountToken) {
    goUsers();
  } else {
    goLogin();
  }
}

// Order matters: logging first, the client ID before any request, the session
// before any screen reads it, and keys only after the router set its handler.
export function boot() {
  initLog();
  initClient({ store, device: deviceInfo() });
  connection.restore();
  registerKeys();
  router.init(document.getElementById('app'));
  initInput({ document });
  if (__DEV__) window.__ss = { router, session, nav };
  log('boot', __VERSION__, navigator.userAgent);
  if (!isTizen()) {
    fitWindow();
    window.addEventListener('resize', fitWindow);
  }
  initHud(() => (router.top() && router.top().name) || '');
  window.addEventListener('samsucks:restart', start);
  // Dev builds only. esbuild folds __DEV__ to false in release, so the bundle holds no js/dev/ code.
  if (__DEV__ && __DEV_HOST__) import('./dev/remote.js').then(m => m.startDevRemote());
  start();
  const splash = document.getElementById('splash');
  setTimeout(() => {
    splash.classList.add('gone');
    setTimeout(() => splash.parentNode && splash.parentNode.removeChild(splash), 400);
  }, 500);
}
