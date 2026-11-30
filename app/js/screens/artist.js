// The artist page: a hero (photo, name, genre and country, Play, Shuffle and, when the artist has a station, Radio),
// a tab row (Popular, one tab per album type that holds albums, Similar, About; each shows when its own data has content),
// and the content of the open tab: the Popular list, a pooled grid of albums or similar artists, or About. Focus zones: hero buttons, tabs, content.
// The shell draws at once from the item passed in; the detail and the albums load as parts, each with its own loader.
// The album tabs appear when the albums and their types have loaded.
// Up from the hero is left to the app, so the chip can take focus. Back is never handled: it leaves the page from any zone.
import { h, setHtml, setText, show, toggleClass } from '../util/dom.js';
import { iconButton, pauseBars, playArrow, radio as radioIcon, shuffle as shuffleIcon } from '../ui/icons.js';
import { createPart } from '../ui/part.js';
import { useAmbience } from '../ui/backdrop.js';
import { session } from '../session.js';
import { Grid } from '../ui/grid.js';
import { createPopularList } from '../ui/popular-list.js';
import { latestRelease, mostPlayedRows } from '../music/artist-popular.js';
import { registry } from '../features/index.js';
import { openDetailTag, openItem, playMusic, pressPlay } from '../nav.js';
import { music, sourceKey } from '../music/session.js';
import { loadAlbumTabs } from '../music/album-types.js';
import { loadSimilarArtists } from '../music/similar.js';
import { createAbout, hasAbout } from '../ui/about.js';
import { createTextPanel } from '../ui/text-panel.js';
import { error } from '../util/log.js';

const PHOTO = 360;
const GRID_TOP = 560;
const GRID_H = 1080 - GRID_TOP - 54; // to 54 px above the bottom of the screen
const GAP_X = 56; // six 240 px tiles end inside the right 5% margin
const SIMILAR_H = 330; // one row of similar tiles; the names that are not in the library sit under it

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
  /** The tabs: { id, label, items, el }, in tab order: Popular, the album type tabs, Similar, About. */
  let tabList = [];
  let current = 0;

  let ownColors = null;
  /** The albums of the current tab. */
  let albums = [];
  const tile = registry.kinds.square;
  const grid = new Grid({
    top: GRID_TOP,
    height: GRID_H,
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
    height: GRID_H,
    onPlay: t => playMusic({ kind: 'artist', item: artist, track: { key: t.key } }),
    onOpen: album => openItem(album),
  });
  el.appendChild(popular.el);
  show(popular.el, false);
  const popularPart = createPart(popular.el, el, 'popular-loader', timers);
  /** The Popular tab, made when it first has content. */
  let popularTab = null;
  const onPopular = () => !!popularTab && tabList[current] === popularTab;
  const panel = createTextPanel(el, { measure });
  /** The About view, once the detail has loaded with a bio or tags. */
  let about = null;
  const onAbout = () => !!(about && tabList[current] && tabList[current].about);

  /** The library similar artists of the Similar tab. */
  let similar = [];
  const similarGrid = new Grid({
    top: GRID_TOP,
    height: SIMILAR_H,
    kind: 'square',
    cols: tile.cols,
    gapX: GAP_X,
    getItem: i => similar[i],
    onSelect: item => openItem(item),
  });
  toggleClass(similarGrid.el, 'hidden', true);
  el.appendChild(similarGrid.el);
  const similarNames = h('div', 'artist-similar-names hidden', el);
  const similarPart = createPart(similarNames, el, 'names-loader', timers);
  /** The grid that shows the current tab. */
  let shownGrid = grid;

  const buttons = h('div', 'artist-buttons', el);
  const play = iconButton(buttons, 'artist-play', 'Play', playArrow);
  const shuffle = iconButton(buttons, 'artist-shuffle', 'Shuffle', shuffleIcon);
  const radio = iconButton(buttons, 'artist-radio hidden', 'Radio', radioIcon);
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
    popular.setActive(zone === 'content' && onPopular());
    show(popular.el, onPopular());
    toggleClass(grid.el, 'hidden', onPopular() || onAbout() || shownGrid !== grid);
    toggleClass(similarGrid.el, 'hidden', shownGrid !== similarGrid);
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
      showPlayState();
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

  /** Shows one tab: the album grid or the similar artists grid takes that tab's items and starts at the first. */
  function showTab(i) {
    current = i;
    const isSimilar = !!tabList[i] && tabList[i].id === 'similar';
    albums = tabList[i] && !isSimilar ? tabList[i].items || [] : [];
    similar = isSimilar ? tabList[i].items : [];
    shownGrid = isSimilar ? similarGrid : grid;
    grid.reset();
    grid.setTotal(albums.length);
    similarGrid.reset();
    similarGrid.setTotal(similar.length);
    const names = isSimilar ? tabList[i].names : [];
    setText(similarNames, names.join(', '));
    toggleClass(similarNames, 'hidden', !names.length);
    toggleClass(similarNames, 'no-tiles', !similar.length);
    render();
  }

  function makeTab(label, tab) {
    const tabEl = h('div', 'artist-tab');
    tabEl.textContent = label;
    tabEl.setAttribute('role', 'tab');
    tabEl.setAttribute('aria-label', label);
    return { ...tab, label, el: tabEl };
  }

  /** The tabs of each source, in tab order. A source adds its tabs when its own data says it has some. */
  const groups = { popular: [], albums: [], similar: [], about: [] };
  /** True once the user has moved to another tab: a later arrival then never changes the tab shown. */
  let touched = false;
  /** True once the albums have loaded or failed: until then no tab shows its content, so no tab requests an image early. */
  let settled = false;

  /** Sets the tabs of one source and puts every tab in order: Popular, Albums..., Similar, About. */
  function setGroup(name, list) {
    const before = tabList[current];
    tabList.forEach(t => tabs.removeChild(t.el));
    groups[name] = list;
    tabList = [].concat(groups.popular, groups.albums, groups.similar, groups.about);
    tabList.forEach(t => tabs.appendChild(t.el));
    const at = tabList.indexOf(before);
    if (touched && at >= 0) current = at;
    else if (settled || tabList[0] === popularTab) showTab(0); // the Popular tab opens at once; the grids wait for the albums
    render();
  }

  let popularTracks = [];
  let mostPlayed = [];
  let allAlbums = [];
  /** Draws the Popular tab from what has landed so far; the tab shows while any of its three parts has content. */
  function renderPopular() {
    popular.setSections([
      { label: 'Popular', rows: popularTracks.map(track => ({ track })) },
      { label: 'Most played', rows: mostPlayedRows(mostPlayed) },
      { label: 'Latest release', album: latestRelease(allAlbums) },
    ]);
    if (!popularTab) popularTab = makeTab('Popular', { id: 'popular' });
    setGroup('popular', popular.count ? [popularTab] : []);
  }

  /** The artist's library section: the one on the item, else the detail's. Throws when neither has it. */
  async function sectionOf(detailLoaded) {
    const section = artist.librarySectionID || ((await detailLoaded) || {}).librarySectionID;
    if (!section) throw new Error('no library section for the artist');
    return section;
  }

  /** Loads the popular and most played tracks; a call that fails leaves its list out. */
  async function loadPopular(detailLoaded) {
    try {
      const section = await sectionOf(detailLoaded);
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
    popularPart.done();
  }

  async function loadAlbums(detailLoaded) {
    try {
      const section = await sectionOf(detailLoaded);
      const typed = await loadAlbumTabs(session.server, section, artist.ratingKey);
      settled = true;
      allAlbums = typed.albums;
      setGroup(
        'albums',
        typed.tabs.map(t => makeTab(t.label, t)),
      );
      renderPopular(); // the latest release card comes from the albums
      await detailLoaded; // the artist's own colours win over the first album's
      const first = typed.albums.find(a => a.UltraBlurColors);
      if (!ownColors && first) paint(first.UltraBlurColors);
    } catch (e) {
      error('artist albums failed', artist.title, e);
      settled = true;
      if (!touched) showTab(0);
    }
    gridPart.done();
  }

  /** Adds the About tab once the detail has a bio or tags. */
  async function addAboutTab(detailLoaded) {
    const detail = await detailLoaded;
    if (!hasAbout(detail)) return;
    about = createAbout(el, panel, (key, tag) => openDetailTag(detail, 8, key, tag));
    about.set(detail);
    setGroup('about', [makeTab('About', { about: true })]);
  }

  /** Adds the Similar tab once the library similar artists and the detail's names are known. */
  async function addSimilarTab(detailLoaded) {
    try {
      const { artists, names } = await loadSimilarArtists(session.server, artist.ratingKey, detailLoaded);
      if (artists.length || names.length) {
        setGroup('similar', [makeTab('Similar', { id: 'similar', items: artists, names })]);
      }
    } catch (e) {
      error('artist similar failed', artist.title, e);
    }
    similarPart.done();
  }

  const detailLoaded = loadDetail();
  loadAlbums(detailLoaded);
  addSimilarTab(detailLoaded);
  addAboutTab(detailLoaded);
  loadPopular(detailLoaded);

  // Play shows Pause while the artist is the music source and the state is not paused; an album of the artist does not count.
  // Radio shows Pause the same way for the artist's station.
  function showPlayState() {
    const notPaused = music.state() !== 'paused';
    const set = (button, label, icon, on) => {
      button.setAttribute('aria-label', on ? 'Pause' : label);
      setHtml(button, on ? pauseBars : icon);
    };
    set(play, 'Play', playArrow, notPaused && music.isSource('artist', artist.ratingKey));
    set(radio, 'Radio', radioIcon, notPaused && !!station && music.isSource('station', sourceKey(station)));
  }
  showPlayState();
  // The page listens until it is destroyed, also while hidden under another screen, so the buttons and album marks are right on return.
  const off = music.onChange(() => {
    showPlayState();
    grid.markPlaying();
    popular.markPlaying();
  });

  function activate() {
    const b = heroButtons()[hero];
    if (b === shuffle) playMusic({ kind: 'artist', item: artist, shuffle: true });
    else if (b === radio) pressPlay({ kind: 'station', item: station });
    else pressPlay({ kind: 'artist', item: artist });
  }

  return {
    el,
    ambience,
    name: 'artist',
    destroy: off,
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
          if (zone === 'content' && (onPopular() ? popular.move(-1) : shownGrid.row > 0 && shownGrid.move(0, -1))) break;
          zone = zone === 'content' ? 'tabs' : 'hero';
          break;
        case 'down':
          if (zone === 'hero') zone = tabList.length ? 'tabs' : 'hero';
          else if (zone === 'tabs' && (onPopular() ? popular.count : shownGrid.total || onAbout())) zone = 'content';
          else if (zone === 'content') onPopular() ? popular.move(1) : shownGrid.move(0, 1);
          break;
        case 'left':
          if (zone === 'hero') hero = Math.max(0, hero - 1);
          else if (zone === 'tabs') {
            touched = true;
            showTab(Math.max(0, current - 1));
          } else if (!onPopular()) shownGrid.move(-1, 0);
          break;
        case 'right':
          if (zone === 'hero') hero = Math.min(heroButtons().length - 1, hero + 1);
          else if (zone === 'tabs') {
            touched = true;
            showTab(Math.min(tabList.length - 1, current + 1));
          } else if (!onPopular()) shownGrid.move(1, 0);
          break;
        case 'enter':
          if (zone === 'hero') activate();
          else if (zone === 'content') (onPopular() ? popular : shownGrid).select();
          break;
        default:
          return false;
      }
      render();
      return true;
    },
  };
}
