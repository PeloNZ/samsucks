// The artist page: a hero (photo, name, genre and country, Play, Shuffle and, when the artist has a station, Radio),
// a tab row (Popular, one tab per album type that holds albums, About, each shown when its data has content),
// and one pooled grid that shows the current tab's albums. Focus zones: hero buttons, tabs, content.
// The shell draws at once from the item passed in; the detail and the albums load as parts, each with its own loader.
// The album tabs appear when the albums and their types have loaded.
// Up from the hero is left to the app, so the chip can take focus. Back is never handled: it leaves the page from any zone.
import { h, setHtml, setText, show, toggleClass } from '../util/dom.js';
import { playArrow, radio as radioIcon, shuffle as shuffleIcon } from '../ui/icons.js';
import { createPart } from '../ui/part.js';
import { useAmbience } from '../ui/backdrop.js';
import { session } from '../session.js';
import { Grid } from '../ui/grid.js';
import { createPopularList } from '../ui/popular-list.js';
import { latestRelease, mostPlayedRows } from '../music/artist-popular.js';
import { registry } from '../features/index.js';
import { openItem, openTagLibrary, playMusic } from '../nav.js';
import { loadAlbumTabs } from '../music/album-types.js';
import { createAbout, hasAbout } from '../ui/artist-about.js';
import { createTextPanel } from '../ui/text-panel.js';
import { error } from '../util/log.js';

const PHOTO = 360;
const GRID_TOP = 560;
const GAP_X = 56; // six 240 px tiles end inside the right 5% margin

/**
 * @param {any} artist
 * @param {{ timers?: import('../util/timers.js').Timers, measure?: () => { content: number, view: number } }} [deps]  `measure` gives the text panel's sizes (a test has no layout).
 */
export function ArtistScreen(artist, { timers, measure } = {}) {
  const el = h('div', 'screen artist');
  const ambience = useAmbience();
  const photo = h('img', 'artist-photo', el);
  photo.src = session.server.image(artist.thumb, PHOTO, PHOTO);
  h('h1', 'artist-name', el).textContent = artist.title;
  const facts = h('div', 'artist-facts', el);
  const factsPart = createPart(facts, el, 'facts-loader', timers);

  const tabs = h('div', 'artist-tabs', el);
  const popularTab = { id: 'popular', label: 'Popular', el: h('div', 'artist-tab') };
  popularTab.el.textContent = popularTab.label;
  popularTab.el.setAttribute('role', 'tab');
  popularTab.el.setAttribute('aria-label', popularTab.label);
  /** The album type tabs that hold albums: { label, items, el }. */
  let albumTabs = [];
  /** The visible tabs, in order: Popular when it has content, then the album tabs. */
  let tabList = [];
  let current = 0;

  let ownColors = null;
  /** The albums of the current tab. */
  let albums = [];
  const tile = registry.kinds.square;
  const grid = new Grid({
    top: GRID_TOP,
    height: 1080 - GRID_TOP - 54,
    kind: 'square',
    cols: tile.cols,
    gapX: GAP_X,
    getItem: i => albums[i],
    onSelect: item => openItem(item),
  });
  el.appendChild(grid.el);
  const gridPart = createPart(grid.el, el, 'albums-loader', timers);
  const popular = createPopularList({
    top: GRID_TOP,
    height: 1080 - GRID_TOP - 54,
    onPlay: t => playMusic({ kind: 'artist', item: artist, track: { key: t.key } }),
    onOpen: album => openItem(album),
  });
  el.appendChild(popular.el);
  show(popular.el, false);
  const panel = createTextPanel(el, { measure });
  /** The About view, once the detail has loaded with a bio or tags. */
  let about = null;
  let aboutTab = null;
  /** What the open tab holds: the popular list, the About view or the albums grid. */
  const onPopular = () => tabList[current] === popularTab;
  const onAbout = () => !!aboutTab && tabList[current] === aboutTab;
  const contentCount = () => (onPopular() ? popular.count : onAbout() ? 1 : albums.length);

  const buttons = h('div', 'artist-buttons', el);
  const button = (className, label, icon) => {
    const b = h('div', 'btn btn-icon ' + className, buttons);
    b.setAttribute('role', 'button');
    b.setAttribute('aria-label', label);
    setHtml(b, icon);
    return b;
  };
  const play = button('artist-play', 'Play', playArrow);
  const shuffle = button('artist-shuffle', 'Shuffle', shuffleIcon);
  const radio = button('artist-radio hidden', 'Radio', radioIcon);
  /** The station the detail names, or null. */
  let station = null;
  /** The visible hero buttons, left to right. */
  const heroButtons = () => [play, shuffle].concat(station ? [radio] : []);
  let hero = 0;
  let zone = 'hero'; // 'hero', 'tabs' or 'content'

  function render() {
    heroButtons().forEach((b, i) => toggleClass(b, 'focus', zone === 'hero' && i === hero));
    tabList.forEach((t, i) => {
      toggleClass(t.el, 'on', i === current);
      toggleClass(t.el, 'focus', zone === 'tabs' && i === current);
    });
    toggleClass(el, 'in-content', zone === 'content');
    popular.setActive(zone === 'content' && onPopular());
    show(popular.el, onPopular());
    toggleClass(grid.el, 'hidden', onPopular() || onAbout());
    if (about) {
      about.show(onAbout());
      about.setFocus(zone === 'content' && onAbout());
    }
  }
  render();

  let colors = null;
  let shown = true;
  // The router calls onHide when another screen covers this one and onShow when it comes back.
  const paint = c => {
    colors = c;
    if (shown) ambience.set(c);
  };

  /** Fills the hero from the detail. Resolves the detail, or undefined when the call fails. */
  async function loadDetail() {
    let detail;
    try {
      detail = await session.server.artist(artist.ratingKey);
      if (!detail) throw new Error('the server has no such artist');
      station = (detail.Stations && detail.Stations.Metadata && detail.Stations.Metadata[0]) || null;
      toggleClass(radio, 'hidden', !station);
      const tags = list => (list || []).map(t => t.tag).join(', ');
      setText(facts, [tags(detail.Genre), tags(detail.Country)].filter(Boolean).join(' · '));
      ownColors = detail.UltraBlurColors || null;
      if (ownColors) paint(ownColors);
      if (hasAbout(detail)) {
        about = createAbout(el, detail, panel, (key, tag) =>
          openTagLibrary({ key: detail.librarySectionID, title: detail.librarySectionTitle }, 8, {
            id: key.toLowerCase(),
            key: tag.id,
            title: tag.tag,
          }),
        );
        aboutTab = { id: 'about', label: 'About', about: true, el: tabEl('About') };
        refreshTabs();
      }
    } catch (e) {
      detail = undefined;
      error('artist detail failed', artist.title, e);
    }
    factsPart.done();
    return detail;
  }

  /** Shows one tab: the popular list, or the grid with that tab's albums from the first. */
  function showTab(i) {
    current = i;
    albums = (tabList[i] && tabList[i].items) || [];
    grid.reset();
    grid.setTotal(albums.length);
    render();
  }

  const tabEl = label => {
    const el = h('div', 'artist-tab');
    el.textContent = label;
    el.setAttribute('role', 'tab');
    el.setAttribute('aria-label', label);
    return el;
  };

  /** Rebuilds the tab order after a part lands. The open tab stays open, except while focus is still on the hero buttons. */
  function refreshTabs() {
    const keep = zone === 'hero' ? null : tabList[current];
    // Each tab shows as soon as its own data says it has content: Popular first, the album tabs, then About.
    tabList = (popular.count ? [popularTab] : []).concat(albumTabs, aboutTab ? [aboutTab] : []);
    // A tab joins the row only while it is shown, so the row holds exactly the visible tabs, in order.
    for (const t of [popularTab].concat(albumTabs, aboutTab ? [aboutTab] : [])) if (t.el.parentNode === tabs) tabs.removeChild(t.el);
    for (const t of tabList) tabs.appendChild(t.el);
    const at = tabList.indexOf(keep);
    if (at === -1 || tabList[current] !== keep) showTab(at === -1 ? 0 : at);
    else render();
  }

  let popularTracks = [];
  let mostPlayed = [];
  let allAlbums = [];
  /** Draws the Popular tab from what has landed so far. */
  function renderPopular() {
    const latest = latestRelease(allAlbums);
    popular.setSections([
      { label: 'Popular', rows: popularTracks.map(track => ({ track })) },
      { label: 'Most played', rows: mostPlayedRows(mostPlayed) },
      { label: 'Latest release', album: latest },
    ]);
    refreshTabs();
  }

  /** Loads the popular and most played tracks; a call that fails leaves its list out. */
  async function loadPopular(detailLoaded) {
    try {
      const section = artist.librarySectionID || ((await detailLoaded) || {}).librarySectionID;
      if (!section) throw new Error('no library section for the artist');
      const part = (call, what) =>
        call.catch(e => {
          error('artist ' + what + ' failed', artist.title, e);
          return [];
        });
      [popularTracks, mostPlayed] = await Promise.all([
        part(session.server.popularTracks(section, artist.ratingKey), 'popular tracks'),
        part(session.server.mostPlayedTracks(section, artist.ratingKey), 'most played'),
      ]);
      renderPopular();
    } catch (e) {
      error('artist popular tab failed', artist.title, e);
    }
  }

  async function loadAlbums(detailLoaded) {
    try {
      const section = artist.librarySectionID || ((await detailLoaded) || {}).librarySectionID;
      if (!section) throw new Error('no library section for the artist');
      const typed = await loadAlbumTabs(session.server, section, artist.ratingKey);
      albumTabs = typed.tabs.map(t => ({ ...t, el: tabEl(t.label) }));
      allAlbums = typed.albums;
      renderPopular();
      await detailLoaded; // the artist's own colours win over the first album's
      const first = typed.albums.find(a => a.UltraBlurColors);
      if (!ownColors && first) paint(first.UltraBlurColors);
    } catch (e) {
      error('artist albums failed', artist.title, e);
    }
    gridPart.done();
  }
  const detailLoaded = loadDetail();
  loadAlbums(detailLoaded);
  loadPopular(detailLoaded);

  function activate() {
    const b = heroButtons()[hero];
    if (b === shuffle) playMusic({ kind: 'artist', item: artist, shuffle: true });
    else if (b === radio) playMusic({ kind: 'station', item: station });
    else playMusic({ kind: 'artist', item: artist });
  }

  return {
    el,
    ambience,
    name: 'artist',
    onShow() {
      shown = true;
      if (colors) ambience.set(colors);
    },
    onHide() {
      shown = false;
    },
    onKey(action) {
      if (panel.isOpen) return panel.onKey(action);
      if (zone === 'content' && onAbout()) {
        if (about.onKey(action)) render();
        else if (action === 'up') {
          zone = 'tabs';
          render();
        } else return false;
        return true;
      }
      switch (action) {
        case 'up':
          if (zone === 'hero') return false; // Up goes to the chip (app.js)
          if (zone === 'content' && (onPopular() ? popular.move(-1) : grid.row > 0 && grid.move(0, -1))) break;
          zone = zone === 'content' ? 'tabs' : 'hero';
          break;
        case 'down':
          if (zone === 'hero') zone = tabList.length ? 'tabs' : 'hero';
          else if (zone === 'tabs' && contentCount()) zone = 'content';
          else if (zone === 'content') (onPopular() ? popular.move(1) : grid.move(0, 1));
          break;
        case 'left':
          if (zone === 'hero') hero = Math.max(0, hero - 1);
          else if (zone === 'tabs') showTab(Math.max(0, current - 1));
          else if (!onPopular()) grid.move(-1, 0);
          break;
        case 'right':
          if (zone === 'hero') hero = Math.min(heroButtons().length - 1, hero + 1);
          else if (zone === 'tabs') showTab(Math.min(tabList.length - 1, current + 1));
          else if (!onPopular()) grid.move(1, 0);
          break;
        case 'enter':
          if (zone === 'hero') activate();
          else if (zone === 'content') (onPopular() ? popular : grid).select();
          break;
        default:
          return false;
      }
      render();
      return true;
    },
  };
}