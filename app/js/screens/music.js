// The Music tab: a tab bar over Discover rows or one pooled grid. The tabs are Discover, Albums, Artists and Playlists.
// Discover is a Stations row (radio stations only), then the section's other hubs (`GET /hubs/sections/{id}`) as
// rows, minus station and mix hubs.
// Albums and Artists are each one `GET /library/sections/{id}/all?type=N&sort=titleSort`, loaded page by page.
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
import { openItem } from '../nav.js';
import { error } from '../util/log.js';

const PAGE = 140;
const GAP_X = 64; // six 240 px tiles fill the grid width

const sectionItems = itemType => (section, start, size) =>
  session.server.items(section.key, start, size, { sort: 'titleSort', type: itemType });

/** Tabs in display order. A grid tab has `load(section, start, size)`, which answers `{ total, items }`. Discover has none. */
const TABS = [
  { id: 'discover', label: 'Discover' },
  { id: 'albums', label: 'Albums', load: sectionItems(9), noun: 'albums', nounOne: 'album' },
  { id: 'artists', label: 'Artists', load: sectionItems(8), noun: 'artists', nounOne: 'artist' },
  {
    id: 'playlists',
    label: 'Playlists',
    load: (_section, start, size) => session.server.playlists(start, size),
    noun: 'playlists',
    nounOne: 'playlist',
  },
];

export function MusicScreen(section) {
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

  const tile = registry.kinds[(registry.section(section) || {}).kind || 'square'];
  let tabIndex = 0;
  let zone = 'rows'; // 'rows' (Discover), 'grid' (Albums, Artists) or 'tabs'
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
    getItem: i => items[i],
    onWarm: (start, end) => {
      if (isFast()) return;
      for (let i = start; i < end; i++) {
        if (items[i]) prefetch(session.server.image(items[i].thumb, tile.w, tile.h));
      }
    },
    onSelect: item => openItem(item),
    onNeed: (start, end) => {
      for (let p = Math.floor(start / PAGE); p <= Math.floor(end / PAGE); p++) loadPage(p);
    },
  });
  el.appendChild(grid.el);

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
    if (pages.has(p) || !TABS[tabIndex].load) return;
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

  function reload() {
    generation++;
    pages = new Map();
    items = [];
    rows = [];
    rowsTrack.innerHTML = '';
    setText(count, '');
    grid.reset();
    if (TABS[tabIndex].load) loadPage(0);
    else loadHubs();
    renderTabs();
  }

  function renderTabs() {
    tabEls.forEach((tabEl, i) => {
      toggleClass(tabEl, 'on', i === tabIndex);
      toggleClass(tabEl, 'focus', zone === 'tabs' && i === tabIndex);
    });
    const discover = !TABS[tabIndex].load;
    toggleClass(grid.el, 'hidden', discover);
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

  return {
    el,
    name: 'music',
    ambience,
    onKey(action) {
      if (zone === 'tabs') {
        switch (action) {
          case 'left':
            pickTab(tabIndex - 1);
            return true;
          case 'right':
            pickTab(tabIndex + 1);
            return true;
          case 'down':
            if (TABS[tabIndex].load) zone = 'grid';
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
          grid.select();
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
