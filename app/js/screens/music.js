// The Music tab: a tab bar over Discover rows or one pooled grid. The tabs are Discover, Albums, Artists and Playlists.
// Discover is a Stations row (radio stations only), then the section's other hubs (`GET /hubs/sections/{id}`) as
// rows, minus station and mix hubs.
// Albums and Artists are each a library (`createLibrary`, app/js/library.js) of item type 9 or 8, with the sorts and
// filters the music section's registry entry declares for that type and its own saved view: yellow, green, blue and CH
// act as in a Movies or TV library.
// Playlists is `GET /playlists?playlistType=audio`: every audio playlist on the server, not only this section's.
import { h, setText, setTransform, toggleClass } from '../util/dom.js';
import { Grid } from '../ui/grid.js';
import { Row } from '../ui/row.js';
import { useAmbience } from '../ui/backdrop.js';
import { session } from '../session.js';
import { prefetch } from '../ui/images.js';
import { isFast } from '../input.js';
import { registry } from '../features/index.js';
import { isStation, isStationHub } from '../features/music.js';
import { openHome, openItem } from '../nav.js';
import { error } from '../util/log.js';
import { music } from '../music/session.js';
import * as store from '../util/store.js';
import { createLibrary } from '../library.js';
import { viewKey } from '../library-view.js';
import { createEmptyState, createFilterPanel, hintHtml } from '../ui/library-parts.js';

const PAGE = 140;
const GAP_X = 64; // six 240 px tiles fill the grid width

/**
 * Tabs in display order. A library tab has the item `type` it lists; Playlists has `load(section, start, size)`, which
 * answers `{ total, items }`. Discover has neither.
 */
const TABS = [
  { id: 'discover', label: 'Discover' },
  { id: 'albums', label: 'Albums', type: 9, noun: 'albums', nounOne: 'album' },
  { id: 'artists', label: 'Artists', type: 8, noun: 'artists', nounOne: 'artist' },
  {
    id: 'playlists',
    label: 'Playlists',
    load: (_section, start, size) => session.server.playlists(start, size),
    noun: 'playlists',
    nounOne: 'playlist',
  },
];

/**
 * @param {any} section
 * @param {{ itemType?: number, filter?: { id: string, key: string, title: string } }} [opts]  `itemType` opens that library tab; with `filter`, the tab opens on that one filter, which is not saved.
 */
export function MusicScreen(section, opts = {}) {
  const el = h('div', 'screen library music');
  const ambience = useAmbience();
  const head = h('header', 'lib-head', el);
  h('h1', 'lib-title', head).textContent = section.title;
  const tabEls = TABS.map(tab => {
    const tabEl = h('div', 'music-tab', head);
    tabEl.textContent = tab.label;
    return tabEl;
  });
  const count = h('div', 'lib-count', head);
  const sortEl = h('div', 'lib-sort', head);
  const activeEl = h('div', 'lib-active', head);
  const focusInfo = h('div', 'lib-focus', el);
  const hint = h('div', 'lib-hint', el);
  const empty = createEmptyState(el);

  // The Music screen opens only for a section the music feature declares.
  const entry = /** @type {import('../features/registry.js').SectionEntry} */ (registry.section(section));
  const tile = registry.kinds[entry.kind || 'square'];
  const isGrid = tab => !!(tab.type || tab.load);

  // One library per library tab, kept for the screen's life, so each tab keeps its own view. All are made when the
  // screen opens (below), so a tab switch creates no DOM node; a library asks the server for nothing until shown.
  /** @type {Record<string, { lib: any, panel: any, tab: any }>} */
  const libs = {};
  function libFor(tab) {
    if (libs[tab.id]) return libs[tab.id];
    const lists = entry.views[tab.type];
    const own = { tab, panel: createFilterPanel(el, lists.filters), lib: null };
    own.lib = createLibrary({
      server: session.server,
      store,
      key: viewKey({
        userId: session.userId == null ? 'none' : session.userId,
        serverId: session.server.id,
        sectionKey: section.key + '.' + tab.type,
      }),
      sectionKey: section.key,
      itemType: tab.type,
      sorts: lists.sorts,
      filters: lists.filters,
      only:
        opts.filter && opts.itemType === tab.type
          ? { id: opts.filter.id, value: { key: opts.filter.key, title: opts.filter.title } }
          : undefined,
      onChange: what => {
        if (current() !== own) return; // another tab is shown
        if (what === 'view') drawView(own);
        else if (what === 'page') drawPage(own);
        else if (what === 'lists') own.panel.render();
      },
    });
    libs[tab.id] = own;
    return own;
  }
  /** The library of the shown tab, or null on Discover and Playlists. */
  const current = () => (TABS[tabIndex].type ? libFor(TABS[tabIndex]) : null);
  const itemAt = i => {
    const own = current();
    return own ? own.lib.item(i) : items[i];
  };
  const first = TABS.findIndex(tab => tab.type && tab.type === opts.itemType);
  let tabIndex = Math.max(0, first);
  let zone = first > 0 ? 'grid' : 'rows'; // 'rows' (Discover), 'grid' (Albums, Artists) or 'tabs'
  let rows = [];
  let rowIndex = 0;
  let pages = new Map(); // page -> 'loading' | true
  let items = [];
  let generation = 0;

  const grid = new Grid({
    top: 200,
    height: 880,
    kind: 'square',
    cols: tile.cols,
    gapX: GAP_X,
    getItem: itemAt,
    onWarm: (start, end) => {
      if (isFast()) return;
      for (let i = start; i < end; i++) {
        const it = itemAt(i);
        if (it) prefetch(session.server.image(it.thumb, tile.w, tile.h));
      }
    },
    onFocus: () => setText(focusInfo, ''), // a CH letter shows until the next move
    onSelect: item => openItem(item),
    onNeed: (start, end) => {
      const own = current();
      if (own) return own.lib.need(start, end);
      for (let p = Math.floor(start / PAGE); p <= Math.floor(end / PAGE); p++) loadPage(p);
    },
  });
  el.appendChild(grid.el);
  TABS.filter(tab => tab.type).forEach(libFor);

  const rowsClip = h('div', 'music-rows', el);
  const rowsTrack = h('div', 'rows-track', rowsClip);

  async function loadHubs() {
    const gen = generation;
    try {
      const hubs = await session.server.sectionHubs(section.key, { stations: true });
      if (gen !== generation) return;
      rowsTrack.innerHTML = '';
      const stationHub = hubs.find(hub => hub.context === 'hub.music.stations');
      const stations = stationHub ? (stationHub.Metadata || []).filter(isStation) : [];
      const shown = (stations.length ? [{ title: stationHub.title, Metadata: stations }] : []).concat(
        hubs.filter(hub => !isStationHub(hub) && hub.Metadata && hub.Metadata.length),
      );
      rows = shown.map(hub => {
        const row = new Row({ title: hub.title, kind: 'square', caption: true, items: hub.Metadata, onSelect: item => openItem(item) });
        rowsTrack.appendChild(row.el);
        return row;
      });
      let y = 0;
      rows.forEach(r => {
        setTransform(r.el, 'translateY(' + y + 'px)');
        y += r.height;
      });
      rowIndex = 0;
    } catch (e) {
      error('music hubs failed', section.title, e);
    }
    if (!rows.length && zone === 'rows') zone = 'tabs'; // nothing to focus in Discover
    renderTabs();
  }

  async function loadPage(p) {
    if (pages.has(p) || !TABS[tabIndex].load) return; // Playlists only: the library tabs load through their library
    if (grid.total && p * PAGE >= grid.total) return;
    pages.set(p, 'loading');
    const gen = generation;
    const tab = TABS[tabIndex];
    try {
      const res = await tab.load(section, p * PAGE, PAGE);
      if (gen !== generation) return;
      res.items.forEach((it, i) => {
        items[p * PAGE + i] = it;
      });
      pages.set(p, true);
      setText(count, res.total + ' ' + (res.total === 1 ? tab.nounOne : tab.noun));
      if (grid.total !== res.total) grid.setTotal(res.total);
      else grid.refresh();
    } catch (e) {
      pages.delete(p);
      error('music page failed', section.title, tab.id, p, e);
    }
  }

  // A library tab's new view: its labels, and an empty grid that the next pages fill.
  function drawView(own) {
    const labels = own.lib.labels;
    setText(focusInfo, '');
    setText(sortEl, labels.sort);
    setText(activeEl, labels.filters.join(' · '));
    empty.setFilters(labels.filters);
    empty.el.classList.add('hidden');
    grid.el.classList.remove('hidden');
    grid.reset();
  }

  function drawPage(own) {
    const showEmpty = own.lib.isEmpty;
    toggleClass(empty.el, 'hidden', !showEmpty);
    toggleClass(grid.el, 'hidden', showEmpty);
    const total = own.lib.total;
    setText(count, total + ' ' + (total === 1 ? own.tab.nounOne : own.tab.noun));
    if (grid.total !== total) grid.setTotal(total);
    else grid.refresh();
  }

  function reload() {
    generation++;
    pages = new Map();
    items = [];
    rows = [];
    rowsTrack.innerHTML = '';
    setText(count, '');
    setText(sortEl, '');
    setText(activeEl, '');
    setText(focusInfo, '');
    empty.el.classList.add('hidden');
    const own = current();
    const lists = own && entry.views[own.tab.type];
    hint.innerHTML = lists ? hintHtml(lists.sorts.length > 0, lists.filters.length > 0) : '';
    if (own) {
      own.lib.reload();
      drawView(own);
    } else {
      grid.reset();
      if (TABS[tabIndex].load) loadPage(0);
      else loadHubs();
    }
    renderTabs();
  }

  // CH: by letter on the first sort ascending with no filter, else by page.
  function jump(own, dir) {
    const to = own.lib.jump(grid.index, dir);
    if (to) {
      grid.focusIndex(to.index);
      setText(focusInfo, to.letter);
    } else grid.moveRows(dir * 3);
  }

  // The colour keys of a library tab, from the tab bar or the grid. Discover and Playlists have none.
  function libraryKey(action) {
    const own = current();
    if (!own) return false;
    switch (action) {
      case 'yellow':
        own.lib.cycleSort();
        return true;
      case 'green':
        own.lib.flipDirection();
        return true;
      case 'blue':
        own.panel.show(own.lib);
        return true;
    }
    return false;
  }

  function renderTabs() {
    tabEls.forEach((tabEl, i) => {
      toggleClass(tabEl, 'on', i === tabIndex);
      toggleClass(tabEl, 'focus', zone === 'tabs' && i === tabIndex);
    });
    const discover = !isGrid(TABS[tabIndex]);
    const own = current();
    toggleClass(grid.el, 'hidden', discover || (own !== null && own.lib.isEmpty));
    toggleClass(rowsClip, 'hidden', !discover);
    toggleClass(grid.ring, 'on', zone === 'grid');
    rows.forEach((r, i) => {
      r.setActive(zone === 'rows' && i === rowIndex);
      toggleClass(r.el, 'above', i < rowIndex);
    });
    setTransform(rowsTrack, 'translateY(' + -rows.slice(0, rowIndex).reduce((y, r) => y + r.height, 0) + 'px)');
  }

  function pickTab(i) {
    if (i < 0 || i >= TABS.length || i === tabIndex) return;
    tabIndex = i;
    reload();
  }
  reload();

  function onRowsKey(action) {
    const row = rows[rowIndex];
    switch (action) {
      case 'left':
        if (row) row.move(-1);
        return true;
      case 'right':
        if (row) row.move(1);
        return true;
      case 'up':
        if (rowIndex === 0) zone = 'tabs';
        else rowIndex--;
        renderTabs();
        return true;
      case 'down':
        if (rowIndex < rows.length - 1) {
          rowIndex++;
          renderTabs();
        }
        return true;
      case 'enter':
        if (row) row.select();
        return true;
      case 'back':
        if (rowIndex > 0 || (row && row.index > 0)) {
          rowIndex = 0;
          rows.forEach(r => r.focusIndex(0));
          renderTabs();
          return true;
        }
        return false;
    }
    return false;
  }

  // The screen listens until it is destroyed, also while hidden under another screen, so the album marks are right on return.
  const off = music.onChange(() => {
    grid.markPlaying();
    rows.forEach(r => r.markPlaying());
  });

  return {
    el,
    name: 'music',
    ambience,
    destroy: off,
    onKey(action) {
      const own = current();
      if (own && own.panel.open) return own.panel.onKey(action);
      if (libraryKey(action)) return true;
      if (zone === 'tabs') {
        switch (action) {
          case 'left':
            if (tabIndex === 0) openHome();
            else pickTab(tabIndex - 1);
            return true;
          case 'right':
            pickTab(tabIndex + 1);
            return true;
          case 'down':
            if (isGrid(TABS[tabIndex])) zone = 'grid';
            else if (rows.length) zone = 'rows';
            renderTabs();
            return true;
        }
        return false; // Up goes to the chip (app.js)
      }
      if (zone === 'rows') return onRowsKey(action);
      switch (action) {
        case 'left':
          grid.move(-1, 0);
          return true;
        case 'right':
          grid.move(1, 0);
          return true;
        case 'down':
          grid.move(0, 1);
          return true;
        case 'up':
          if (grid.row === 0) {
            zone = 'tabs';
            renderTabs();
          } else grid.move(0, -1);
          return true;
        case 'enter':
          if (own && own.lib.isEmpty)
            own.lib.clearFilters(); // Enter on "Clear filters"
          else grid.select();
          return true;
        case 'pageup':
        case 'pagedown':
          if (!own) return false;
          jump(own, action === 'pageup' ? -1 : 1);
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
