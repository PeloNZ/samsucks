// A whole library as a virtualized poster grid, loaded page by page.
// Yellow cycles the sort field; green flips its direction; CH▲/CH▼ jump by letter (A–Z ascending) or by page.
import { h, setText } from '../util/dom.js';
import { Grid } from '../ui/grid.js';
import { useAmbience } from '../ui/backdrop.js';
import { session } from '../session.js';
import { prefetch } from '../ui/images.js';
import { isFast } from '../input.js';
import { openItem, playItem } from '../nav.js';
import { error } from '../util/log.js';
import { present } from '../present.js';
import { registry } from '../features/index.js';
import {
  defaultView,
  viewParams,
  viewLabels,
  flipDirection,
  cycleSort,
  setFilter,
  clearFilters,
  canJumpByLetter,
} from '../library-view.js';

const PAGE = 140;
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
  let pages = new Map(); // page -> 'loading' | true
  let items = [];
  let letters = []; // [{ title: 'A', start: 0 }]
  let generation = 0;

  const entry = registry.section(section);
  const hasSorts = !!(entry.sorts && entry.sorts.length);
  const hasFilters = !!(entry.filters && entry.filters.length);
  hint.innerHTML =
    (hasSorts ? '<i class="key-yellow"></i> Sort &nbsp;&nbsp; <i class="key-green"></i> Direction &nbsp;&nbsp; ' : '') +
    (hasFilters ? '<i class="key-blue"></i> Filters &nbsp;&nbsp; ' : '') +
    'CH ▲▼ Jump';
  let view = defaultView(section.type);
  const filterRows = (entry.filters || []).filter(f => f.kind === 'flag');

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
  let viewAtOpen = null;
  const isOpen = () => panel.classList.contains('open');
  function renderPanel() {
    rows.forEach((row, i) => {
      row.classList.toggle('focus', i === panelIndex);
      if (i < filterRows.length) row.classList.toggle('on', !!view.filters[filterRows[i].id]);
    });
  }
  function openPanel() {
    viewAtOpen = view;
    panelIndex = 0;
    renderPanel();
    panel.classList.add('open');
  }
  function closePanel() {
    panel.classList.remove('open');
    if (JSON.stringify(view.filters) !== JSON.stringify(viewAtOpen.filters)) reload();
  }
  function panelKey(action) {
    if (action === 'back' || action === 'blue') closePanel();
    else if (action === 'up') panelIndex = Math.max(0, panelIndex - 1);
    else if (action === 'down') panelIndex = Math.min(rows.length - 1, panelIndex + 1);
    else if (action === 'enter') {
      if (panelIndex < filterRows.length) {
        const id = filterRows[panelIndex].id;
        view = setFilter(view, id, view.filters[id] ? null : true);
      } else view = clearFilters(view);
    }
    if (isOpen()) renderPanel();
    return true;
  }
  const type = entry.itemType;
  const tile = registry.kinds[entry.kind];

  const grid = new Grid({
    top: 200,
    height: 880,
    getItem: i => items[i],
    onWarm: (start, end) => {
      if (isFast()) return;
      for (let i = start; i < end; i++) {
        if (items[i]) prefetch(session.server.image(items[i].thumb, tile.w, tile.h));
      }
    },
    onFocus: (item, index) => {
      if (!item) {
        setText(focusInfo, '');
        return;
      }
      setText(focusInfo, item.title + '   ' + present(item, 'grid').meta);
      ambience.set(item.UltraBlurColors);
    },
    onSelect: item => openItem(item),
    onNeed: (start, end) => {
      for (let p = Math.floor(start / PAGE); p <= Math.floor(end / PAGE); p++) loadPage(p);
    },
  });
  el.appendChild(grid.el);

  async function loadPage(p) {
    if (pages.has(p)) return;
    if (grid.total && p * PAGE >= grid.total) return;
    pages.set(p, 'loading');
    const gen = generation;
    try {
      const res = await session.server.items(section.key, p * PAGE, PAGE, { ...viewParams(view), type });
      if (gen !== generation) return;
      res.items.forEach((it, i) => {
        items[p * PAGE + i] = it;
      });
      pages.set(p, true);
      if (p === 0) {
        const showEmpty = !res.items.length && viewLabels(view).filters.length > 0;
        emptyEl.classList.toggle('hidden', !showEmpty);
        grid.el.classList.toggle('hidden', showEmpty);
        if (showEmpty) setText(focusInfo, '');
      }
      setText(count, res.total + ' ' + entry.noun);
      if (grid.total !== res.total) {
        grid.setTotal(res.total);
      } else {
        grid.refresh();
      }
      if (p === 0 && res.items[0]) grid.onFocus(grid.current(), grid.index);
    } catch (e) {
      pages.delete(p);
      error('library page failed', section.title, p, e);
    }
  }

  async function loadLetters() {
    letters = [];
    if (!canJumpByLetter(view)) return;
    try {
      const mc = await session.server.get('/library/sections/' + section.key + '/firstCharacter', { type });
      let start = 0;
      letters = (mc.Directory || []).map(d => {
        const l = { title: d.title, start };
        start += d.size;
        return l;
      });
    } catch (e) {
      /* letter jump just won't work */
    }
  }

  function reload() {
    generation++;
    pages = new Map();
    items = [];
    const labels = viewLabels(view);
    setText(sortEl, labels.sort);
    setText(activeEl, labels.filters.join(' · '));
    setText(emptyFilters, labels.filters.join(' · '));
    emptyEl.classList.add('hidden');
    grid.el.classList.remove('hidden');
    grid.reset();
    loadPage(0);
    loadLetters();
  }
  reload();

  function jump(dir) {
    if (letters.length) {
      const i = grid.index;
      let li = letters.findIndex((l, k) => i >= l.start && (k === letters.length - 1 || i < letters[k + 1].start));
      li = Math.max(0, Math.min(letters.length - 1, li + dir));
      grid.focusIndex(letters[li].start);
      setText(focusInfo, letters[li].title);
    } else {
      grid.moveRows(dir * 3);
    }
  }

  return {
    el,
    name: 'library',
    ambience,
    onKey(action) {
      if (isOpen()) return panelKey(action);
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
          if (!emptyEl.classList.contains('hidden')) {
            view = clearFilters(view);
            reload();
          } else grid.select();
          return true;
        case 'play':
        case 'playpause':
          if (grid.current()) playItem(grid.current());
          return true;
        case 'yellow':
          if (!hasSorts) return false;
          view = cycleSort(view);
          reload();
          return true;
        case 'green':
          if (!hasSorts) return false;
          view = flipDirection(view);
          reload();
          return true;
        case 'blue':
          if (!filterRows.length) return false;
          openPanel();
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
