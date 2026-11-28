// The artist page: the artist's albums in a row and a Play all button.
// Down moves from the button to the row, Up back. Enter on an album opens its page; Enter on Play all plays every track.
import { h, toggleClass } from '../util/dom.js';
import { Row } from '../ui/row.js';
import { session } from '../session.js';
import { music } from '../music/session.js';
import { openItem } from '../nav.js';
import { error } from '../util/log.js';

const PHOTO = 360;

export function ArtistScreen(artist) {
  const el = h('div', 'screen artist');
  const photo = h('img', 'artist-photo', el);
  photo.src = session.server.image(artist.thumb, PHOTO, PHOTO);
  h('h1', 'artist-name', el).textContent = artist.title;

  const play = h('div', 'btn artist-play', el);
  play.textContent = 'Play all';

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
          zone = 'button';
          break;
        case 'left':
        case 'right':
          if (zone === 'row') albums.move(action === 'left' ? -1 : 1);
          break;
        case 'enter':
          if (zone === 'row') albums.select();
          else music.play({ kind: 'artist', item: artist }).catch(e => error('artist play failed', artist.title, e));
          break;
        default:
          return false;
      }
      render();
      return true;
    },
  };
}
