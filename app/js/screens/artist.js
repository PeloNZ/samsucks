// The artist page: a hero (photo, name, Play, Shuffle and, when the artist has a station, Radio).
// The shell draws at once from the item passed in; the detail call fills the rest.
// Up from the hero is left to the app, so the chip can take focus.
import { h, setHtml, setText, toggleClass } from '../util/dom.js';
import { playArrow, radio as radioIcon, shuffle as shuffleIcon } from '../ui/icons.js';
import { useAmbience } from '../ui/backdrop.js';
import { session } from '../session.js';
import { playMusic } from '../nav.js';
import { error } from '../util/log.js';

const PHOTO = 360;

export function ArtistScreen(artist) {
  const el = h('div', 'screen artist');
  const ambience = useAmbience();
  const photo = h('img', 'artist-photo', el);
  photo.src = session.server.image(artist.thumb, PHOTO, PHOTO);
  h('h1', 'artist-name', el).textContent = artist.title;
  const facts = h('div', 'artist-facts', el);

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

  function render() {
    heroButtons().forEach((b, i) => toggleClass(b, 'focus', i === hero));
  }
  render();

  let ownColors = null;
  let albums = [];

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
    try {
      const section = artist.librarySectionID || (detail && detail.librarySectionID);
      albums = await session.server.artistAlbums(section, artist.ratingKey);
      const first = albums.find(a => a.UltraBlurColors);
      if (!ownColors && first) ambience.set(first.UltraBlurColors);
    } catch (e) {
      error('artist albums failed', artist.title, e);
    }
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
          return false; // Up goes to the chip (app.js)
        case 'left':
          hero = Math.max(0, hero - 1);
          break;
        case 'right':
          hero = Math.min(heroButtons().length - 1, hero + 1);
          break;
        case 'enter':
          activate();
          break;
        default:
          return false;
      }
      render();
      return true;
    },
  };
}
