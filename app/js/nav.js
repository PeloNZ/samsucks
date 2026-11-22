// Where selecting things goes. Kept in one place so screens don't import each other.
import * as router from './router.js';
import { connection } from './connection.js';
import { DetailScreen } from './screens/detail.js';
import { LibraryScreen } from './screens/library.js';
import { PlayerScreen } from './screens/player.js';
import { SearchScreen } from './screens/search.js';
import { SettingsScreen } from './screens/settings.js';
import { UsersScreen } from './screens/users.js';

export function openItem(item) {
  if (item.type === 'clip') {
    playItem(item);
    return;
  }
  router.push(DetailScreen(item));
}

export function playItem(item, opts) {
  if (item.type === 'show' || item.type === 'season') {
    // Play on a show means "the next episode"; the detail screen resolves it.
    router.push(DetailScreen(item, { autoplay: true }));
    return;
  }
  router.push(PlayerScreen(item, opts || {}));
}

export function openLibrary(section) {
  router.push(LibraryScreen(section));
}

export function openSearch() {
  router.push(SearchScreen());
}

export function openSettings() {
  router.push(SettingsScreen());
}

export function showServerPicker(picker) {
  router.push(picker);
}

// At launch the user screen replaces the whole stack. From Settings (`fromSettings`) it goes on top,
// so Back returns to Settings. The caller's onDone resets the stack when the switch finishes.
export function showUsers(onDone, onSignOut, { fromSettings = false } = {}) {
  const screen = UsersScreen({ connection, onDone, onSignOut, canGoBack: fromSettings, openPicker: showServerPicker });
  if (fromSettings) router.push(screen);
  else router.reset(screen);
}
