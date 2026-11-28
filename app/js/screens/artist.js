// The artist page: the artist's albums in a row and a Play all button.
import { h } from '../util/dom.js';

export function ArtistScreen(_artist) {
  const el = h('div', 'screen artist');
  return { el, name: 'artist' };
}
