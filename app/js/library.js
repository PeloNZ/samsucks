// One open library: the Library view and its saving, the loaded pages and total, the letter index, and the filter
// panel's draft and value lists. The screen draws this state and maps keys to commands.
// It takes its server, store and lists as arguments and imports no singleton, so a test drives it with fakes.
import {
  canJumpByLetter,
  clearFilters,
  cycleSort,
  dropMissing,
  flipDirection,
  restoreView,
  sameFilters,
  saveView,
  setFilter,
  VIEW_KEY_PREFIX,
  viewLabels,
  viewParams,
} from './library-view.js';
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
 * @property {{ id: string, value: import('./library-view.js').FilterValue }} [only]  Opens the library on this one filter, on the saved sort. Such a library never saves its view, so the saved view stays as it was.
 * @property {(what: 'view' | 'page' | 'letters' | 'lists', page?: number) => void} onChange  `page` names the page that landed.
 */

/** @param {LibraryDeps} deps */
export function createLibrary({ server, store, key, sectionKey, itemType, sorts, filters, only, onChange }) {
  if (key.indexOf(VIEW_KEY_PREFIX) !== 0) throw new Error('Library store key "' + key + '" must start with "' + VIEW_KEY_PREFIX + '"');
  // The view helpers read a section's sorts and filters from a registry; this one answers with the library's own.
  // The helpers read only `section()`, so the object is cast to the registry type they name.
  const spec = /** @type {any} */ ({ section: () => ({ sorts, filters }) });
  const TYPE = 'library';
  let view = restoreView(read(), TYPE, spec);
  if (only) view = { ...view, filters: { [only.id]: only.value } };
  /** @type {Map<number, 'loading' | true>} */
  let pages = new Map();
  let items = [];
  let total = 0;
  let emptyPage = false; // page 0 came back with no item
  let generation = 0; // each reload ends the answers of the one before
  let letters = []; // [{ title: 'A', start: 0 }], only while CH jumps by letter
  let open = false; // the filter panel is open; its edits change the view, and closing saves and reloads
  let viewAtOpen = null;
  /** @type {Record<string, any>} */
  let lists = {}; // value list by filter id while the panel is open: 'loading', 'error' or the values
  let panelGen = 0; // an answer for an earlier open of the panel is ignored
  // The view the grid shows and the store holds: while the panel is open, the view at open; its edits are a draft.
  const committed = () => (open ? viewAtOpen : view);

  function read() {
    try {
      return store.get(key);
    } catch (e) {
      return undefined; // a store that throws leaves the default view
    }
  }

  function save() {
    if (only) return;
    try {
      store.set(key, saveView(committed()));
    } catch (e) {
      // A full or broken store: the view works for this visit.
    }
  }

  function change(next) {
    view = next;
    save();
    reload();
    onChange('view'); // after the reload, so a screen that resets its grid finds page 0 already asked for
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

  async function loadList(f) {
    const gen = panelGen;
    lists[f.id] = 'loading';
    let result;
    try {
      result = await server.filterValues(sectionKey, f.id, itemType);
    } catch (e) {
      error('library filter list failed', sectionKey, f.id, e);
      result = 'error';
    }
    if (gen !== panelGen) return;
    lists[f.id] = result;
    if (Array.isArray(result)) {
      // A saved value the server no longer lists goes, from the view and from the view at open.
      const kept = dropMissing(view, { [f.id]: result });
      if (Object.keys(kept.filters).length !== Object.keys(view.filters).length) {
        view = kept;
        viewAtOpen = dropMissing(viewAtOpen, { [f.id]: result });
        save();
        reload();
        onChange('view');
      }
    }
    onChange('lists');
  }

  async function loadLetters() {
    if (!canJumpByLetter(committed(), spec)) return;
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
      const res = await server.items(sectionKey, p * PAGE, PAGE, { ...viewParams(committed(), spec), type: itemType });
      if (gen !== generation) return;
      res.items.forEach((it, i) => {
        items[p * PAGE + i] = it;
      });
      pages.set(p, true);
      total = res.total;
      if (p === 0) emptyPage = !res.items.length;
      onChange('page', p);
    } catch (e) {
      if (gen !== generation) return;
      pages.delete(p); // a later need() asks again
      error('library page failed', sectionKey, p, e);
    }
  }

  return {
    /** The view; while the panel is open, the panel's draft. */
    get view() {
      return view;
    },
    /** The header sort label and the labels of the active filters. */
    get labels() {
      return viewLabels(committed(), spec);
    },
    /** Plex query parameters for an items request. */
    get params() {
      return viewParams(committed(), spec);
    },
    /** The one answer to "is any filter on?". */
    get hasFilters() {
      return Object.keys(committed().filters).length > 0;
    },
    /** True when CH jumps by letter: the first sort, ascending, no filter. */
    get canJumpByLetter() {
      return canJumpByLetter(committed(), spec);
    },
    /** The item at grid index `i`, or undefined while its page loads. */
    item: i => items[i],
    get total() {
      return total;
    },
    /** True when a filter is on and page 0 holds no item: the screen shows "Clear filters". */
    get isEmpty() {
      return emptyPage && Object.keys(committed().filters).length > 0;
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
    /** True while the filter panel is open. */
    get open() {
      return open;
    },
    /** Value list by filter id while the panel is open: 'loading', 'error' or the values. */
    get lists() {
      return lists;
    },
    /** Opens the panel on a draft of the view and asks for each value filter's list. */
    openPanel() {
      open = true;
      viewAtOpen = view;
      panelGen++;
      lists = {};
      filters.filter(f => f.kind === 'value').forEach(loadList);
    },
    /** Closes the panel; saves and reloads once, only when a filter value differs from the value at open. */
    closePanel() {
      open = false;
      panelGen++;
      lists = {};
      if (sameFilters(view.filters, viewAtOpen.filters)) return;
      save();
      reload();
      onChange('view');
    },
    /** @param {string} id */
    toggleFlag(id) {
      view = setFilter(view, id, view.filters[id] ? null : true);
    },
    /**
     * Moves a value filter one step through Any and its list; it stops at both ends.
     * @param {string} id
     * @param {number} dir
     */
    stepValue(id, dir) {
      const list = lists[id];
      if (!Array.isArray(list)) return;
      const chosen = view.filters[id];
      const at = chosen && chosen !== true ? list.findIndex(v => v.key === chosen.key) + 1 : 0;
      const next = Math.max(0, Math.min(list.length, at + dir));
      view = setFilter(view, id, next ? list[next - 1] : null);
    },
    /** Asks again for a list that failed. @param {string} id */
    retryList(id) {
      const f = filters.find(x => x.id === id && x.kind === 'value');
      if (f && open) loadList(f);
    },
    cycleSort() {
      change(cycleSort(view, spec));
    },
    flipDirection() {
      change(flipDirection(view));
    },
    /** Takes every filter off: in the panel's draft while it is open, else at once. */
    clearFilters() {
      if (open) view = clearFilters(view);
      else change(clearFilters(view));
    },
  };
}
