// The artist page: a hero (photo, name, genre and country, Play, Shuffle and, when the artist has a station, Radio),
// a tab row with one Albums tab, and a pooled grid of every album. Focus zones: hero buttons, tabs, content.
// The shell draws at once from the item passed in; the detail and the albums load as parts, each with its own loader.
// Up from the hero is left to the app, so the chip can take focus. Back is never handled: it leaves the page from any zone.
import { h, setHtml, setText, toggleClass } from '../util/dom.js';
import { playArrow, radio as radioIcon, shuffle as shuffleIcon } from '../ui/icons.js';
import { createPart } from '../ui/part.js';
import { useAmbience } from '../ui/backdrop.js';
import { session } from '../session.js';
import { Grid } from '../ui/grid.js';
import { registry } from '../features/index.js';
import { openItem, playMusic } from '../nav.js';
import { error } from '../util/log.js';

const PHOTO = 360;
const GRID_TOP = 560;
const GAP_X = 64; // six 240 px tiles fill the grid width

/**
 * @param {any} artist
 * @param {{ timers?: import('../util/timers.js').Timers }} [deps]
 */
export function ArtistScreen(artist, { timers } = {}) {
  const el = h('div', 'screen artist');
  const ambience = useAmbience();
  const photo = h('img', 'artist-photo', el);
  photo.src = session.server.image(artist.thumb, PHOTO, PHOTO);
  h('h1', 'artist-name', el).textContent = artist.title;
  const facts = h('div', 'artist-facts', el);
  const factsPart = createPart(facts, el, 'facts-loader', timers);

  const tabs = h('div', 'artist-tabs', el);
  const albumsTab = h('div', 'artist-tab on', tabs);
  albumsTab.textContent = 'Albums';
  albumsTab.setAttribute('role', 'tab');
  albumsTab.setAttribute('aria-label', 'Albums');

  let ownColors = null;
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
    toggleClass(albumsTab, 'focus', zone === 'tabs');
    toggleClass(el, 'in-content', zone === 'content');
  }
  render();


  async function load() {
    let detail;
    try {
      detail = await session.server.artist(artist.ratingKey);
      station = (detail && detail.Stations && detail.Stations.Metadata && detail.Stations.Metadata[0]) || null;
      toggleClass(radio, 'hidden', !station);
      const tags = list => (list || []).map(t => t.tag).join(', ');
      setText(facts, [tags(detail.Genre), tags(detail.Country)].filter(Boolean).join(' · '));
      ownColors = detail.UltraBlurColors || null;
      if (ownColors) ambience.set(ownColors);
    } catch (e) {
      error('artist detail failed', artist.title, e);
    }
    factsPart.done();
    try {
      const section = artist.librarySectionID || (detail && detail.librarySectionID);
      albums = await session.server.artistAlbums(section, artist.ratingKey);
      grid.setTotal(albums.length);
      const first = albums.find(a => a.UltraBlurColors);
      if (!ownColors && first) ambience.set(first.UltraBlurColors);
    } catch (e) {
      error('artist albums failed', artist.title, e);
    }
    gridPart.done();
  }
  load();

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
    onKey(action) {
      switch (action) {
        case 'up':
          if (zone === 'hero') return false; // Up goes to the chip (app.js)
          if (zone === 'content' && grid.row > 0) grid.move(0, -1);
          else zone = zone === 'content' ? 'tabs' : 'hero';
          break;
        case 'down':
          if (zone === 'hero') zone = 'tabs';
          else if (zone === 'tabs' && albums.length) zone = 'content';
          else if (zone === 'content') grid.move(0, 1);
          break;
        case 'left':
          if (zone === 'hero') hero = Math.max(0, hero - 1);
          else if (zone === 'content') grid.move(-1, 0);
          break;
        case 'right':
          if (zone === 'hero') hero = Math.min(heroButtons().length - 1, hero + 1);
          else if (zone === 'content') grid.move(1, 0);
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
