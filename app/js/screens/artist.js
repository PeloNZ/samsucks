// The artist page: a hero (photo, name, genre and country, Play, Shuffle and, when the artist has a station, Radio),
// a tab row with one tab per album type that holds albums (Albums, Singles and EPs, Live, Compilations, Other),
// and one pooled grid that shows the current tab's albums. Focus zones: hero buttons, tabs, content.
// The shell draws at once from the item passed in; the detail and the albums load as parts, each with its own loader.
// The album tabs appear when the albums and their types have loaded.
// Up from the hero is left to the app, so the chip can take focus. Back is never handled: it leaves the page from any zone.
import { h, setHtml, setText, toggleClass } from '../util/dom.js';
import { playArrow, radio as radioIcon, shuffle as shuffleIcon } from '../ui/icons.js';
import { createPart } from '../ui/part.js';
import { useAmbience } from '../ui/backdrop.js';
import { session } from '../session.js';
import { Grid } from '../ui/grid.js';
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
  /** The album type tabs that hold albums: { label, items, el }. */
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
  const panel = createTextPanel(el, { measure });
  /** The About view, once the detail has loaded with a bio or tags. */
  let about = null;
  const onAbout = () => !!(about && tabList[current] && tabList[current].about);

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
    if (about) {
      about.show(onAbout());
      about.setFocus(zone === 'content' && onAbout());
    }
    toggleClass(grid.el, 'hidden', onAbout());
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
    } catch (e) {
      detail = undefined;
      error('artist detail failed', artist.title, e);
    }
    factsPart.done();
    return detail;
  }

  /** Shows one album tab: the grid takes that tab's albums and starts at the first. */
  function showTab(i) {
    current = i;
    albums = (tabList[i] && tabList[i].items) || [];
    grid.reset();
    grid.setTotal(albums.length);
    render();
  }

  function addTab(label, tab) {
    const el = h('div', 'artist-tab', tabs);
    el.textContent = label;
    el.setAttribute('role', 'tab');
    el.setAttribute('aria-label', label);
    tabList.push({ ...tab, label, el });
  }

  async function loadAlbums(detailLoaded) {
    try {
      const section = artist.librarySectionID || ((await detailLoaded) || {}).librarySectionID;
      if (!section) throw new Error('no library section for the artist');
      const typed = await loadAlbumTabs(session.server, section, artist.ratingKey);
      tabList = [];
      typed.tabs.forEach(t => addTab(t.label, t));
      showTab(0);
      await detailLoaded; // the artist's own colours win over the first album's
      const first = typed.albums.find(a => a.UltraBlurColors);
      if (!ownColors && first) paint(first.UltraBlurColors);
    } catch (e) {
      error('artist albums failed', artist.title, e);
    }
    const detail = await detailLoaded;
    if (hasAbout(detail)) {
      about = createAbout(el, detail, panel, (key, tag) =>
        openTagLibrary({ key: detail.librarySectionID, title: detail.librarySectionTitle }, 8, {
          id: key.toLowerCase(),
          key: tag.id,
          title: tag.tag,
        }),
      );
      addTab('About', { about: true });
    }
    gridPart.done();
  }
  loadAlbums(loadDetail());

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
          if (zone === 'content' && grid.row > 0) grid.move(0, -1);
          else zone = zone === 'content' ? 'tabs' : 'hero';
          break;
        case 'down':
          if (zone === 'hero') zone = tabList.length ? 'tabs' : 'hero';
          else if (zone === 'tabs' && (albums.length || onAbout())) zone = 'content';
          else if (zone === 'content') grid.move(0, 1);
          break;
        case 'left':
          if (zone === 'hero') hero = Math.max(0, hero - 1);
          else if (zone === 'tabs') showTab(Math.max(0, current - 1));
          else grid.move(-1, 0);
          break;
        case 'right':
          if (zone === 'hero') hero = Math.min(heroButtons().length - 1, hero + 1);
          else if (zone === 'tabs') showTab(Math.min(tabList.length - 1, current + 1));
          else grid.move(1, 0);
          break;
        case 'enter':
          if (zone === 'hero') activate();
          else if (zone === 'content') grid.select();
          break;
        default:
          return false;
      }
      render();
      return true;
    },
  };
}
