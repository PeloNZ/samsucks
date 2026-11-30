// Where selecting things goes. Kept in one place so screens don't import each other.
import * as router from './router.js';
import { connection } from './connection.js';
import { registry } from './features/index.js';
import { error, warn } from './util/log.js';
import { music } from './music/session.js';
import { AlbumScreen } from './screens/album.js';
import { PlaylistScreen } from './screens/playlist.js';
import { ArtistScreen } from './screens/artist.js';
import { DetailScreen } from './screens/detail.js';
import { HomeScreen } from './screens/home.js';
import { LibraryScreen } from './screens/library.js';
import { MusicScreen } from './screens/music.js';
import { NowPlayingScreen } from './screens/nowplaying.js';
import { PlayerScreen } from './screens/player.js';
import { SearchScreen } from './screens/search.js';
import { SettingsScreen } from './screens/settings.js';
import { UsersScreen } from './screens/users.js';

// The one table from screen id to screen constructor. A route from a feature names a screen by id.
const SCREENS = {
  album: AlbumScreen,
  artist: ArtistScreen,
  detail: DetailScreen,
  player: PlayerScreen,
  'now-playing': NowPlayingScreen,
  library: LibraryScreen,
  music: MusicScreen,
  playlist: PlaylistScreen,
};

/**
 * @param {import('./features/registry.js').Route | null} route
 * @param {Record<string, (item: any, opts?: any) => any>} [table]
 */
export function screenFor(route, table = SCREENS) {
  if (!route) return null;
  const build = table[route.screen];
  if (!build) {
    warn('unknown screen id', route.screen);
    return null;
  }
  return build(route.item, route.opts);
}

const QUEUE_KINDS = ['album', 'artist', 'playlist', 'station', 'track'];

/** @param {import('./features/registry.js').Route | null} route */
function openRoute(route) {
  // A now-playing route with an item means: play the item, and stay on the screen.
  // The route's `kind` option wins over the item type: a station has the playlist type.
  if (route && route.screen === 'now-playing' && route.item) {
    const kind = (route.opts && route.opts.kind) || route.item.type;
    if (QUEUE_KINDS.indexOf(kind) < 0) warn('no queue for item type', kind);
    else playMusic({ ...route.opts, kind, item: route.item });
    return;
  }
  const screen = screenFor(route);
  if (screen) router.push(screen);
}

/**
 * The route for an item: what its type entry gives for Enter (`open`) or Play (`play`).
 * Warns, and gives no route, when the type has no entry or no `play`.
 * @param {{type: string}} item
 * @param {'open' | 'play'} how
 * @param {Record<string, any>} [opts]  Options for Play.
 * @param {import('./features/registry.js').Registry} [reg]
 * @returns {import('./features/registry.js').Route | null}
 */
export function itemRoute(item, how, opts, reg = registry) {
  const entry = reg.type(item.type);
  if (!entry || (how === 'play' && !entry.play)) {
    warn(`no ${how} for item type`, item.type);
    return null;
  }
  return how === 'play' ? entry.play(item, opts) : entry.open(item);
}

export function openItem(item) {
  openRoute(itemRoute(item, 'open'));
}

export function playItem(item, opts) {
  openRoute(itemRoute(item, 'play', opts));
}

/**
 * @param {{type: string}} section
 * @param {import('./features/registry.js').Registry} [reg]
 * @returns {import('./features/registry.js').Route | null}
 */
export function libraryRoute(section, reg = registry) {
  const entry = reg.section(section);
  return entry ? { screen: entry.screen, item: section } : null;
}

export function openLibrary(section) {
  openRoute(libraryRoute(section));
}

/**
 * The route to a music library of one item type, filtered by one tag. The filter is a view that is not saved.
 * @param {{ key: string|number, title: string }} section  The music section.
 * @param {8 | 9} itemType  8 opens Artists, 9 opens Albums.
 * @param {{ id: string, key: string|number, title: string }} filter  The filter id ('style' or 'mood'), the tag id and the tag name.
 * @param {import('./features/registry.js').Registry} [reg]
 * @returns {import('./features/registry.js').Route | null}
 */
export function tagLibraryRoute(section, itemType, filter, reg = registry) {
  const owner = reg.sectionWithView(itemType);
  if (!owner) return null;
  return {
    screen: owner.entry.screen,
    item: { type: owner.type, key: String(section.key), title: section.title },
    opts: { itemType, filter: { id: filter.id, key: String(filter.key), title: filter.title } },
  };
}

/**
 * Opens the library of one item type in the music section of an artist or album detail, filtered by one of its chips.
 * @param {{ librarySectionID: string|number, librarySectionTitle: string }} detail
 * @param {8 | 9} itemType
 * @param {string} key  The chip row key: 'Style' or 'Mood'.
 * @param {{ id: number, tag: string }} tag
 */
export function openDetailTag(detail, itemType, key, tag) {
  const section = { key: detail.librarySectionID, title: detail.librarySectionTitle };
  openRoute(tagLibraryRoute(section, itemType, { id: key.toLowerCase(), key: tag.id, title: tag.tag }));
}

export function openSearch() {
  router.push(SearchScreen());
}

export function openNowPlaying() {
  openRoute({ screen: 'now-playing', item: undefined });
}

/**
 * Plays a music source and keeps the user on the screen they are on. Now-playing opens from the chip (`openMusic`).
 * @param {import('./music/session.js').PlaySource} source
 */
export function playMusic(source) {
  return music.play(source).catch(e => error('music play failed', source.kind, source.item.title, e));
}

/**
 * A press on a Play button: for the source that plays, is paused or is being made it cancels the wait, pauses or
 * resumes; for another source it starts that source and keeps the user on the screen.
 * @param {import('./music/session.js').PlaySource} source
 */
export function pressPlay(source) {
  if (!music.isSource(source.kind, source.item.ratingKey || source.item.key)) return playMusic(source);
  const state = music.state();
  if (state === 'loading') music.stop();
  else if (state === 'paused') music.resume();
  else music.pause();
  return Promise.resolve();
}

/**
 * Opens now-playing. With nothing playing, resumes the queue stored by an earlier app run first, unless the user left
 * the screen that asked while the queue was read.
 */
export function openMusic() {
  if (music.current()) return openNowPlaying();
  const asker = router.top();
  return music
    .resumeStored()
    .then(() => music.current() && router.top() === asker && openNowPlaying())
    .catch(e => error('music resume failed', e));
}

// Home (Movies and TV) replaces the whole stack.
export function openHome() {
  router.reset(HomeScreen());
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
