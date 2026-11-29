// One open library: the Library view and its saving, the loaded pages and total, and the letter index. The screen
// draws this state and maps keys to commands.
// It takes its server, store and lists as arguments and imports no singleton, so a test drives it with fakes.
import { canJumpByLetter, clearFilters, cycleSort, flipDirection, restoreView, saveView, viewLabels, viewParams } from './library-view.js';
import { error } from './util/log.js';

const PAGE = 140; // items per request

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
export function createLibrary({ server, store, key, sectionKey, itemType, sorts, filters, onChange }) {
  // The view helpers read a section's sorts and filters from a registry; this one answers with the library's own.
  // The helpers read only `section()`, so the object is cast to the registry type they name.
  const lists = /** @type {any} */ ({ section: () => ({ sorts, filters }) });
  const TYPE = 'library';
  let view = restoreView(read(), TYPE, lists);
  /** @type {Map<number, 'loading' | true>} */
  let pages = new Map();
  let items = [];
  let total = 0;
  let emptyPage = false; // page 0 came back with no item
  let generation = 0; // each reload ends the answers of the one before
  let letters = []; // [{ title: 'A', start: 0 }], only while CH jumps by letter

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
    reload();
  }

  function reload() {
    generation++;
    pages = new Map();
    items = [];
    total = 0;
    emptyPage = false;
    letters = [];
    loadPage(0);
    loadLetters();
  }

  async function loadLetters() {
    if (!canJumpByLetter(view, lists)) return;
    const gen = generation;
    try {
      const found = await server.firstCharacters(sectionKey, itemType);
      if (gen !== generation) return;
      let start = 0;
      letters = found.map(d => {
        const l = { title: d.title, start };
        start += d.size;
        return l;
      });
      onChange('letters');
    } catch (e) {
      // Without letters CH jumps by page.
    }
  }

  async function loadPage(p) {
    if (pages.has(p) || (total && p * PAGE >= total)) return;
    pages.set(p, 'loading');
    const gen = generation;
    try {
      const res = await server.items(sectionKey, p * PAGE, PAGE, { ...viewParams(view, lists), type: itemType });
      if (gen !== generation) return;
      res.items.forEach((it, i) => {
        items[p * PAGE + i] = it;
      });
      pages.set(p, true);
      total = res.total;
      if (p === 0) emptyPage = !res.items.length;
      onChange('page');
    } catch (e) {
      if (gen !== generation) return;
      pages.delete(p); // a later need() asks again
      error('library page failed', sectionKey, p, e);
    }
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
    /** The item at grid index `i`, or undefined while its page loads. */
    item: i => items[i],
    get total() {
      return total;
    },
    /** True when a filter is on and page 0 holds no item: the screen shows "Clear filters". */
    get isEmpty() {
      return emptyPage && Object.keys(view.filters).length > 0;
    },
    /** Loads the pages that cover grid indexes `start` to `end`. */
    need(start, end) {
      for (let p = Math.floor(start / PAGE); p <= Math.floor(end / PAGE); p++) loadPage(p);
    },
    /** Drops every loaded page and loads page 0 again. */
    reload,
    /**
     * A CH jump from grid index `from`: the start of the next (`dir` 1) or previous (-1) letter, clamped at the first
     * and last letter; null when the jump is by page.
     * @param {number} from
     * @param {number} dir
     * @returns {{ index: number, letter: string } | null}
     */
    jump(from, dir) {
      if (!letters.length) return null;
      let li = letters.findIndex((l, k) => from >= l.start && (k === letters.length - 1 || from < letters[k + 1].start));
      li = Math.max(0, Math.min(letters.length - 1, li + dir));
      return { index: letters[li].start, letter: letters[li].title };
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
