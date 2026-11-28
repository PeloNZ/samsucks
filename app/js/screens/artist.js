// The artist page: the artist's albums in a row and a Play all button.
import { h } from '../util/dom.js';
import { Row } from '../ui/row.js';
import { session } from '../session.js';
import { error } from '../util/log.js';

export function ArtistScreen(artist) {
  const el = h('div', 'screen artist');
  h('h1', 'artist-name', el).textContent = artist.title;

  const rowBox = h('div', 'artist-albums', el);
  const albums = new Row({ title: 'Albums', kind: 'square', caption: true });
  rowBox.appendChild(albums.el);

  async function load() {
    try {
      albums.setItems(await session.server.children(artist.ratingKey));
    } catch (e) {
      error('artist albums failed', artist.title, e);
    }
  }
  load();

  return { el, name: 'artist' };
}
