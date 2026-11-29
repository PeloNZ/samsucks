// The artist page: the artist's albums in a row and a Play all button.
// Down moves from the button to the row, Up back. Enter on an album opens its page; Enter on Play all plays every track and opens now-playing.
import { h, setHtml, toggleClass } from '../util/dom.js';
import { playArrow } from '../ui/icons.js';
import { Row } from '../ui/row.js';
import { session } from '../session.js';
import { openItem, playMusic } from '../nav.js';
import { error } from '../util/log.js';

const PHOTO = 360;

export function ArtistScreen(artist) {
  const el = h('div', 'screen artist');
  const photo = h('img', 'artist-photo', el);
  photo.src = session.server.image(artist.thumb, PHOTO, PHOTO);
  h('h1', 'artist-name', el).textContent = artist.title;

  const play = h('div', 'btn btn-icon artist-play', el);
  play.setAttribute('role', 'button');
  play.setAttribute('aria-label', 'Play all');
  setHtml(play, playArrow);

  const rowBox = h('div', 'artist-albums', el);
  const albums = new Row({ title: 'Albums', kind: 'square', caption: true, onSelect: item => openItem(item) });
  rowBox.appendChild(albums.el);

  let zone = 'button'; // 'button' or 'row'

  function render() {
    toggleClass(play, 'focus', zone === 'button');
    albums.setActive(zone === 'row');
  }
  render();

  async function load() {
    try {
      albums.setItems(await session.server.children(artist.ratingKey));
    } catch (e) {
      error('artist albums failed', artist.title, e);
    }
  }
  load();

  return {
    el,
    name: 'artist',
    onKey(action) {
      switch (action) {
        case 'down':
          if (zone === 'button' && albums.items.length) zone = 'row';
          break;
        case 'up':
          if (zone === 'button') return false; // Up goes to the chip (app.js)
          zone = 'button';
          break;
        case 'left':
        case 'right':
          if (zone === 'row') albums.move(action === 'left' ? -1 : 1);
          break;
        case 'enter':
          if (zone === 'row') albums.select();
          else playMusic({ kind: 'artist', item: artist });
          break;
        default:
          return false;
      }
      render();
      return true;
    },
  };
}
