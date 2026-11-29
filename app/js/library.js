// One open library: the Library view and its saving. The screen draws this state and maps keys to commands.
// It takes its server, store and lists as arguments and imports no singleton, so a test drives it with fakes.
import {
  canJumpByLetter,
  clearFilters,
  cycleSort,
  flipDirection,
  restoreView,
  saveView,
  viewLabels,
  viewParams,
} from './library-view.js';

/**
 * @typedef {object} LibraryDeps
 * @property {any} server  The Plex server (`items`, `firstCharacters`, `filterValues`).
 * @property {{ get: (key: string, fallback?: any) => any, set: (key: string, value: any) => void }} store
 * @property {string} key  Store key of the saved view; it starts with `VIEW_KEY_PREFIX`, so sign-out removes it.
 * @property {string} sectionKey
 * @property {number} itemType  Plex type of the listed items.
 * @property {import('./features/registry.js').SortEntry[]} sorts  In cycle order; the first is the default.
 * @property {import('./features/registry.js').FilterEntry[]} filters
 * @property {(what: 'view' | 'page' | 'letters' | 'lists') => void} onChange
 */

/** @param {LibraryDeps} deps */
export function createLibrary({ store, key, sorts, filters, onChange }) {
  // The view helpers read a section's sorts and filters from a registry; this one answers with the library's own.
  const lists = { section: () => ({ sorts, filters }) };
  const TYPE = 'library';
  let view = restoreView(read(), TYPE, lists);

  function read() {
    try {
      return store.get(key);
    } catch (e) {
      return undefined; // a store that throws leaves the default view
    }
  }

  function save() {
    try {
      store.set(key, saveView(view));
    } catch (e) {
      // A full or broken store: the view works for this visit.
    }
  }

  function change(next) {
    view = next;
    save();
    onChange('view');
  }

  return {
    get view() {
      return view;
    },
    /** The header sort label and the labels of the active filters. */
    get labels() {
      return viewLabels(view, lists);
    },
    /** Plex query parameters for an items request. */
    get params() {
      return viewParams(view, lists);
    },
    /** The one answer to "is any filter on?". */
    get hasFilters() {
      return Object.keys(view.filters).length > 0;
    },
    /** True when CH jumps by letter: the first sort, ascending, no filter. */
    get canJumpByLetter() {
      return canJumpByLetter(view, lists);
    },
    cycleSort() {
      change(cycleSort(view, lists));
    },
    flipDirection() {
      change(flipDirection(view));
    },
    clearFilters() {
      change(clearFilters(view));
    },
  };
}
