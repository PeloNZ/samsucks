// The Music tab: a tab bar over one pooled grid. Albums and Artists are built; Discover and Playlists come later.
// Each tab is one `GET /library/sections/{id}/all?type=N&sort=titleSort`, loaded page by page.
import { h, setText, toggleClass } from '../util/dom.js';
import { Grid } from '../ui/grid.js';
import { useAmbience } from '../ui/backdrop.js';
import { session } from '../session.js';
import { prefetch } from '../ui/images.js';
import { isFast } from '../input.js';
import { registry } from '../features/index.js';
import { error } from '../util/log.js';

const PAGE = 140;
const GAP_X = 64; // six 240 px tiles fill the grid width

/** Tabs in display order. `itemType` is the Plex item type the tab lists: 9 album, 8 artist. */
const TABS = [
  { id: 'albums', label: 'Albums', itemType: 9, noun: 'albums', nounOne: 'album' },
  { id: 'artists', label: 'Artists', itemType: 8, noun: 'artists', nounOne: 'artist' },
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
    const tab = TABS[tabIndex];
    try {
      const res = await session.server.items(section.key, p * PAGE, PAGE, { sort: 'titleSort', type: tab.itemType });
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
    tabEls.forEach((tabEl, i) => toggleClass(tabEl, 'on', i === tabIndex));
    grid.reset();
    loadPage(0);
  }
  reload();

  return { el, name: 'music', ambience };
}
