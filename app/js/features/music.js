// Music: the second feature module. Pure data and pure functions; imports no screen, router, session or DOM.
// Audiobook libraries have the same Plex section type as Music and show as music.
// Screens for the artist and now-playing ids do not exist yet; a route to one opens nothing.

const joinParts = parts => parts.filter(Boolean).join(' · ');

const open = screen => item => ({ screen, item });
const play = (item, opts) => ({ screen: 'now-playing', item, opts: opts || {} });

/**
 * True for a hub that holds radio stations or mix builders. Discover drops these; the Stations row (ticket 15) takes the station hub.
 * Assumption, unverified until the server probe (ticket 01): the hub's `context` or `hubIdentifier` holds "station" or "mix".
 * @param {{ context?: string, hubIdentifier?: string }} hub
 */
export const isStationHub = hub => /station|mix/i.test((hub.context || '') + ' ' + (hub.hubIdentifier || ''));

/** @type {import('./registry.js').Feature} */
export const music = {
  id: 'music',
  kinds: { square: { w: 240, h: 240, cols: 6 } },
  sections: {
    artist: { itemType: 8, noun: 'artists', nounOne: 'artist', kind: 'square', screen: 'music' },
  },
  types: {
    artist: {
      rowKind: 'square',
      open: open('artist'),
      play,
      art: item => item.thumb || '',
      subtitle: item => (item.childCount ? item.childCount + (item.childCount === 1 ? ' album' : ' albums') : ''),
    },
    album: {
      rowKind: 'square',
      open: open('album'),
      play,
      art: item => item.thumb || '',
      subtitle: item => joinParts([item.parentTitle, item.year]),
    },
    playlist: {
      rowKind: 'square',
      open: open('playlist'),
      art: item => item.composite || item.thumb || '',
      subtitle: item => (item.leafCount ? item.leafCount + (item.leafCount === 1 ? ' track' : ' tracks') : ''),
    },
    track: {
      rowKind: 'square',
      open: item => play(item),
      play,
      art: item => item.thumb || item.parentThumb || item.grandparentThumb || '',
      subtitle: item => joinParts([item.grandparentTitle, item.parentTitle]),
    },
  },
};
