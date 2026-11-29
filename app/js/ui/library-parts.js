// The parts a library grid screen draws around a createLibrary (app/js/library.js): the key hint line, the empty
// state and the filter panel. The Movies/TV library screen and the Music screen's grid tabs share them.
import { h, setText } from '../util/dom.js';

/**
 * The hint line: the colour keys the library offers, then CH.
 * @param {boolean} hasSorts
 * @param {boolean} hasFilters
 */
export function hintHtml(hasSorts, hasFilters) {
  return (
    (hasSorts ? '<i class="key-yellow"></i> Sort &nbsp;&nbsp; <i class="key-green"></i> Direction &nbsp;&nbsp; ' : '') +
    (hasFilters ? '<i class="key-blue"></i> Filters &nbsp;&nbsp; ' : '') +
    'CH ▲▼ Jump'
  );
}

/**
 * The empty state: shown when the first page has no item and a filter is on. Enter on it clears the filters.
 * @param {HTMLElement} parent
 */
export function createEmptyState(parent) {
  const el = h('div', 'lib-empty hidden', parent);
  h('div', 'lib-empty-title', el).textContent = 'Nothing matches';
  const filters = h('div', 'lib-empty-filters', el);
  h('div', 'lib-empty-clear focus', el).textContent = 'Clear filters';
  return {
    el,
    /** @param {string[]} labels  The active filter labels. */
    setFilters: labels => setText(filters, labels.join(' · ')),
  };
}

/**
 * The filter panel of one library: a row per filter and a Clear filters row, made once; moving only changes classes.
 * @param {HTMLElement} parent
 * @param {import('../features/registry.js').FilterEntry[]} filters
 */
export function createFilterPanel(parent, filters) {
  const el = h('div', 'lib-panel', parent);
  const rows = filters.map(f => {
    const row = h('div', 'lib-row', el);
    row.textContent = f.label;
    return row;
  });
  const clearRow = h('div', 'lib-row', el);
  clearRow.textContent = 'Clear filters';
  rows.push(clearRow);
  let index = 0;
  /** @type {any} */
  let lib = null; // the createLibrary the panel edits while it is open

  function rowText(f) {
    if (f.kind !== 'value') return f.label;
    const list = lib.lists[f.id];
    if (list === 'error') return f.label + ': Could not load. Press Enter to retry';
    const chosen = lib.view.filters[f.id];
    if (Array.isArray(list)) return f.label + ': ' + (chosen ? chosen.title : 'Any');
    return f.label + (chosen ? ': ' + chosen.title : '');
  }

  function render() {
    if (!lib) return;
    rows.forEach((row, i) => {
      row.classList.toggle('focus', i === index);
      if (i >= filters.length) return;
      const f = filters[i];
      setText(row, rowText(f));
      if (f.kind === 'flag') row.classList.toggle('on', !!lib.view.filters[f.id]);
    });
  }

  return {
    el,
    render,
    /** True while the panel is open. */
    get open() {
      return !!lib;
    },
    /** Opens the panel on a library's draft. */
    show(library) {
      lib = library;
      index = 0;
      lib.openPanel();
      render();
      el.classList.add('open');
    },
    /**
     * The panel's keys. Back or blue close it; it takes every key while open.
     * @param {string} action
     */
    onKey(action) {
      const f = filters[index];
      if (action === 'back' || action === 'blue') {
        el.classList.remove('open');
        const closing = lib;
        lib = null;
        closing.closePanel();
        return true;
      }
      if (action === 'up') index = Math.max(0, index - 1);
      else if (action === 'down') index = Math.min(rows.length - 1, index + 1);
      else if (action === 'left' || action === 'right') {
        if (f && f.kind === 'value') lib.stepValue(f.id, action === 'left' ? -1 : 1);
      } else if (action === 'enter') {
        if (!f) lib.clearFilters();
        else if (f.kind === 'flag') lib.toggleFlag(f.id);
        else if (lib.lists[f.id] === 'error') lib.retryList(f.id);
      }
      render();
      return true;
    },
  };
}
