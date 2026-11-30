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
import { createEmptyState, createFilterPanel, hintHtml } from '../ui/library-parts.js';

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
  hint.innerHTML = hintHtml(hasSorts, filterRows.length > 0);
  const tile = registry.kinds[entry.kind];

  const empty = createEmptyState(el);
  const emptyEl = empty.el;
  const panel = createFilterPanel(el, filterRows);

  let letterShown = false; // the focus line shows a CH letter, until the next move

  const lib = createLibrary({
    server: session.server,
    store,
    key: viewKey({ userId: session.userId == null ? 'none' : session.userId, serverId: session.server.id, sectionKey: section.key }),
    sectionKey: section.key,
    itemType: entry.itemType,
    sorts: entry.sorts || [],
    filters: filterRows,
    onChange: what => {
      if (what === 'view') drawView();
      else if (what === 'page') drawPage();
      else if (what === 'lists') panel.render();
    },
  });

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
      letterShown = false;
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
    letterShown = false; // a new view starts with no CH letter; page 0 fills the line
    setText(focusInfo, '');
    const labels = lib.labels;
    setText(sortEl, labels.sort);
    setText(activeEl, labels.filters.join(' · '));
    empty.setFilters(labels.filters);
    emptyEl.classList.add('hidden');
    grid.el.classList.remove('hidden');
    grid.reset();
  }

  function drawPage() {
    const showEmpty = lib.isEmpty;
    emptyEl.classList.toggle('hidden', !showEmpty);
    grid.el.classList.toggle('hidden', showEmpty);
    if (showEmpty) setText(focusInfo, '');
    setText(count, lib.total + ' ' + (lib.total === 1 ? entry.nounOne : entry.noun));
    if (grid.total !== lib.total) grid.setTotal(lib.total);
    else grid.refresh();
    // A page that holds the focused item fills the focus line, unless it shows a CH letter.
    if (!letterShown && !showEmpty && grid.current()) grid.onFocus(grid.current(), grid.index);
  }

  lib.reload();
  drawView();

  function jump(dir) {
    const to = lib.jump(grid.index, dir);
    if (to) {
      grid.focusIndex(to.index);
      setText(focusInfo, to.letter);
      letterShown = true;
    } else grid.moveRows(dir * 3);
  }

  return {
    el,
    name: 'library',
    ambience,
    onKey(action) {
      if (panel.open) return panel.onKey(action);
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
          if (!grid.current()) return false;
          playItem(grid.current());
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
          panel.show(lib);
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
