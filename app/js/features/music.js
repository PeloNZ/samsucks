// Music: the second feature module. Pure data and pure functions; imports no screen, router, session or DOM.
// Audiobook libraries have the same Plex section type as Music and show as music.
// An item's `play` route names the now-playing screen: nav.js plays the item and does not open that screen.
import { trackCount } from '../util/format.js';

// Played means nothing for music: its tiles carry no badge.
const noBadge = () => '';
const joinParts = parts => parts.filter(Boolean).join(' · ');

const open = screen => item => ({ screen, item });
const play = (item, opts) => ({ screen: 'now-playing', item, opts: opts || {} });

/**
 * True for a hub that holds radio stations or mix builders. Discover drops these.
 * A real server's stations hub has the context `hub.music.stations`; a mix hub was not seen, so "mix" is a guess.
 * @param {{ context?: string, hubIdentifier?: string }} hub
 */
/**
 * True for a radio station: a smart audio playlist item with `radio: "1"` (probe.md row 12). Mix Builders, which need
 * Plex Pass, are left out; none was seen on a real server, so `radio` is the only test.
 * @param {{ radio?: string }} item
 */
export const isStation = item => item.radio === '1';

/** @typedef {import('./registry.js').Look} StationLook */
const cream = 'var(--cream)';
/** @type {Record<string, StationLook>} By the name in the station guid `tv.plex://station/{name}`. */
const stationLooks = {
  library: { bg: '#1f2a3c', symbol: 'libraryMusic', color: cream },
  'deep-cuts': { bg: '#26331f', symbol: 'diamond', color: cream },
  history: { bg: '#3a3220', symbol: 'history', color: cream },
  album: { bg: '#3a2523', symbol: 'album', color: cream },
};
/** @type {StationLook} */
const defaultStationLook = { bg: 'var(--raised)', symbol: 'radio', color: 'var(--coral)' };

/**
 * The art the app draws for a station, which has no image. Null for an item that is not a station.
 * @param {{ radio?: string, guid?: string }} item
 * @returns {StationLook | null}
 */
export const stationLook = item => {
  if (!isStation(item)) return null;
  const name = /^tv\.plex:\/\/station\/(.+)$/.exec(item.guid || '');
  return (name && Object.prototype.hasOwnProperty.call(stationLooks, name[1]) && stationLooks[name[1]]) || defaultStationLook;
};

export const isStationHub = hub => /station|mix/i.test((hub.context || '') + ' ' + (hub.hubIdentifier || ''));

// Sorts and filters of the Albums (9) and Artists (8) tabs, from the lists the server offers (probe.md, ticket 21).
// The Artist sort is the server's compound key; its descending form puts `:desc` after the artist.
/** @type {import('./registry.js').SortEntry[]} */
const albumSorts = [
  { key: 'titleSort', label: 'A–Z', natural: 'asc' },
  {
    key: 'artist.titleSort,album.titleSort,album.index,album.id,album.originallyAvailableAt',
    descKey: 'artist.titleSort:desc,album.titleSort,album.index,album.id,album.originallyAvailableAt',
    label: 'Artist',
    natural: 'asc',
  },
  { key: 'originallyAvailableAt', label: 'Release date', natural: 'desc' },
  { key: 'addedAt', label: 'Recently added', natural: 'desc' },
  { key: 'lastViewedAt', label: 'Recently played', natural: 'desc' },
  { key: 'viewCount', label: 'Most played', natural: 'desc' },
  { key: 'userRating', label: 'Rating', natural: 'desc' },
];
/** @type {import('./registry.js').SortEntry[]} */
const artistSorts = [
  { key: 'titleSort', label: 'A–Z', natural: 'asc' },
  { key: 'addedAt', label: 'Recently added', natural: 'desc' },
  { key: 'lastViewedAt', label: 'Recently played', natural: 'desc' },
  { key: 'viewCount', label: 'Most played', natural: 'desc' },
];
/** @param {string} id @param {string} label @returns {import('./registry.js').FilterEntry} */
const valueFilter = (id, label) => ({ id, label, kind: 'value' });
const albumFilters = [
  valueFilter('genre', 'Genre'),
  valueFilter('style', 'Style'),
  valueFilter('mood', 'Mood'),
  valueFilter('decade', 'Decade'),
];
const artistFilters = [
  valueFilter('genre', 'Genre'),
  valueFilter('style', 'Style'),
  valueFilter('mood', 'Mood'),
  valueFilter('country', 'Country'),
];

/** @type {import('./registry.js').Feature} */
export const music = {
  id: 'music',
  kinds: { square: { w: 240, h: 240, cols: 6 } },
  // Global Search shows these hubs (Q13); the main Home shows no music (Q15), so they are not `hubTypes`.
  searchHubTypes: ['artist', 'album', 'track'],
  sections: {
    artist: {
      itemType: 8,
      noun: 'artists',
      nounOne: 'artist',
      kind: 'square',
      screen: 'music',
      views: { 9: { sorts: albumSorts, filters: albumFilters }, 8: { sorts: artistSorts, filters: artistFilters } },
    },
  },
  types: {
    artist: {
      rowKind: 'square',
      open: open('artist'),
      play,
      art: item => item.thumb || '',
      badge: noBadge,
      subtitle: item => (item.childCount ? item.childCount + (item.childCount === 1 ? ' album' : ' albums') : ''),
    },
    album: {
      rowKind: 'square',
      open: open('album'),
      play,
      art: item => item.thumb || '',
      badge: noBadge,
      subtitle: item => joinParts([item.parentTitle, item.year]),
    },
    playlist: {
      rowKind: 'square',
      // A radio station has the playlist type; Enter plays it as a station queue.
      open: item => (isStation(item) ? play(item, { kind: 'station' }) : { screen: 'playlist', item }),
      art: item => item.composite || item.thumb || '',
      badge: noBadge,
      look: stationLook,
      subtitle: item => (item.leafCount ? trackCount(item.leafCount) : ''),
    },
    track: {
      rowKind: 'square',
      open: item => play(item),
      play,
      art: item => item.thumb || item.parentThumb || item.grandparentThumb || '',
      badge: noBadge,
      subtitle: item => joinParts([item.grandparentTitle, item.parentTitle]),
    },
  },
};
