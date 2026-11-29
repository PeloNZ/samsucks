// A whole library as a virtualized poster grid, loaded page by page.
// Yellow cycles the sort field; green flips its direction; CH▲/CH▼ jump by letter (A–Z ascending) or by page.
import { h, setText } from '../util/dom.js';
import { Grid } from '../ui/grid.js';
import { useAmbience } from '../ui/backdrop.js';
import { session } from '../session.js';
import { prefetch } from '../ui/images.js';
import { isFast } from '../input.js';
import { openItem, playItem } from '../nav.js';
import { present } from '../present.js';
import { registry } from '../features/index.js';
import * as store from '../util/store.js';
import { createLibrary } from '../library.js';
import { viewKey } from '../library-view.js';

export function LibraryScreen(section) {
  const el = h('div', 'screen library');
  const ambience = useAmbience();
  const head = h('header', 'lib-head', el);
  h('h1', 'lib-title', head).textContent = section.title;
  const count = h('div', 'lib-count', head);
  const sortEl = h('div', 'lib-sort', head);
  const activeEl = h('div', 'lib-active', head);
  const focusInfo = h('div', 'lib-focus', el);
  const hint = h('div', 'lib-hint', el);

  const entry = registry.section(section);
  const hasSorts = !!(entry.sorts && entry.sorts.length);
  const filterRows = entry.filters || [];
  hint.innerHTML =
    (hasSorts ? '<i class="key-yellow"></i> Sort &nbsp;&nbsp; <i class="key-green"></i> Direction &nbsp;&nbsp; ' : '') +
    (filterRows.length ? '<i class="key-blue"></i> Filters &nbsp;&nbsp; ' : '') +
    'CH ▲▼ Jump';
  const tile = registry.kinds[entry.kind];

  // Empty state: shown when the first page has no item and a filter is on.
  const emptyEl = h('div', 'lib-empty hidden', el);
  h('div', 'lib-empty-title', emptyEl).textContent = 'Nothing matches';
  const emptyFilters = h('div', 'lib-empty-filters', emptyEl);
  const emptyClear = h('div', 'lib-empty-clear focus', emptyEl);
  emptyClear.textContent = 'Clear filters';

  // Filter panel: rows are made once; moving only changes classes.
  const panel = h('div', 'lib-panel', el);
  const rows = filterRows.map(f => {
    const row = h('div', 'lib-row', panel);
    row.textContent = f.label;
    return row;
  });
  const clearRow = h('div', 'lib-row', panel);
  clearRow.textContent = 'Clear filters';
  rows.push(clearRow);
  let panelIndex = 0;

  const lib = createLibrary({
    server: session.server,
    store,
    key: viewKey({ userId: session.userId == null ? 'none' : session.userId, serverId: session.server.id, sectionKey: section.key }),
    sectionKey: section.key,
    itemType: entry.itemType,
    sorts: entry.sorts || [],
    filters: filterRows,
    onChange: (what, page) => {
      if (what === 'view') drawView();
      else if (what === 'page') drawPage(page);
      else if (what === 'lists' && lib.open) renderPanel();
    },
  });

  function rowText(f) {
    if (f.kind !== 'value') return f.label;
    const list = lib.lists[f.id];
    if (list === 'error') return f.label + ': Could not load. Press Enter to retry';
    const chosen = lib.view.filters[f.id];
    if (Array.isArray(list)) return f.label + ': ' + (chosen ? chosen.title : 'Any');
    return f.label + (chosen ? ': ' + chosen.title : '');
  }
  function renderPanel() {
    rows.forEach((row, i) => {
      row.classList.toggle('focus', i === panelIndex);
      if (i >= filterRows.length) return;
      const f = filterRows[i];
      setText(row, rowText(f));
      if (f.kind === 'flag') row.classList.toggle('on', !!lib.view.filters[f.id]);
    });
  }
  function panelKey(action) {
    const f = filterRows[panelIndex];
    if (action === 'back' || action === 'blue') {
      panel.classList.remove('open');
      lib.closePanel();
      return true;
    }
    if (action === 'up') panelIndex = Math.max(0, panelIndex - 1);
    else if (action === 'down') panelIndex = Math.min(rows.length - 1, panelIndex + 1);
    else if (action === 'left' || action === 'right') {
      if (f && f.kind === 'value') lib.stepValue(f.id, action === 'left' ? -1 : 1);
    } else if (action === 'enter') {
      if (!f) lib.clearFilters();
      else if (f.kind === 'flag') lib.toggleFlag(f.id);
      else if (lib.lists[f.id] === 'error') lib.retryList(f.id);
    }
    renderPanel();
    return true;
  }

  const grid = new Grid({
    top: 200,
    height: 880,
    getItem: i => lib.item(i),
    onWarm: (start, end) => {
      if (isFast()) return;
      for (let i = start; i < end; i++) {
        const it = lib.item(i);
        if (it) prefetch(session.server.image(it.thumb, tile.w, tile.h));
      }
    },
    onFocus: item => {
      if (!item) {
        setText(focusInfo, '');
        return;
      }
      setText(focusInfo, item.title + '   ' + present(item, 'grid').meta);
      ambience.set(item.UltraBlurColors);
    },
    onSelect: item => openItem(item),
    onNeed: (start, end) => lib.need(start, end),
  });
  el.appendChild(grid.el);

  // A new view: the header labels, and an empty grid that the next pages fill.
  function drawView() {
    const labels = lib.labels;
    setText(sortEl, labels.sort);
    setText(activeEl, labels.filters.join(' · '));
    setText(emptyFilters, labels.filters.join(' · '));
    emptyEl.classList.add('hidden');
    grid.el.classList.remove('hidden');
    grid.reset();
  }

  /** @param {number} page */
  function drawPage(page) {
    const showEmpty = lib.isEmpty;
    emptyEl.classList.toggle('hidden', !showEmpty);
    grid.el.classList.toggle('hidden', showEmpty);
    if (showEmpty) setText(focusInfo, '');
    setText(count, lib.total + ' ' + (lib.total === 1 ? entry.nounOne : entry.noun));
    if (grid.total !== lib.total) grid.setTotal(lib.total);
    else grid.refresh();
    // Page 0 fills the focus line once; a later page must not overwrite a CH letter shown there.
    if (page === 0 && !showEmpty && grid.current()) grid.onFocus(grid.current(), grid.index);
  }

  lib.reload();
  drawView();

  function jump(dir) {
    const to = lib.jump(grid.index, dir);
    if (to) {
      grid.focusIndex(to.index);
      setText(focusInfo, to.letter);
    } else grid.moveRows(dir * 3);
  }

  return {
    el,
    name: 'library',
    ambience,
    onKey(action) {
      if (lib.open) return panelKey(action);
      switch (action) {
        case 'left':
          grid.move(-1, 0);
          return true;
        case 'right':
          grid.move(1, 0);
          return true;
        case 'up':
          grid.move(0, -1);
          return true;
        case 'down':
          grid.move(0, 1);
          return true;
        case 'pageup':
          jump(-1);
          return true;
        case 'pagedown':
          jump(1);
          return true;
        case 'enter':
          if (!emptyEl.classList.contains('hidden')) lib.clearFilters();
          else grid.select();
          return true;
        case 'play':
        case 'playpause':
          if (grid.current()) playItem(grid.current());
          return true;
        case 'yellow':
          if (!hasSorts) return false;
          lib.cycleSort();
          return true;
        case 'green':
          if (!hasSorts) return false;
          lib.flipDirection();
          return true;
        case 'blue':
          if (!filterRows.length) return false;
          panelIndex = 0;
          lib.openPanel();
          renderPanel();
          panel.classList.add('open');
          return true;
        case 'back':
          if (grid.row > 2) {
            grid.focusIndex(0);
            return true;
          }
          return false;
      }
      return false;
    },
  };
}
