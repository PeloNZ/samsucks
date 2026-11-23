// Movies & TV: the first feature module. Pure data and pure functions; imports no screen, router, session or DOM.
import { episodeLabel } from '../util/format.js';
import { defaultArt, isBackdrop, isLandscape, unwatchedCount, watchedBadge } from '../util/present-fields.js';

// Open goes to the detail screen; play goes to the player. A clip opens by playing.
const openDetail = item => ({ screen: 'detail', item });
const playPlayer = (item, opts) => ({ screen: 'player', item, opts: opts || {} });
// Play on a show means "the next episode"; the detail screen resolves it.
const playDetail = item => ({ screen: 'detail', item, opts: { autoplay: true } });
const routes = { open: openDetail, play: playPlayer };
const showRoutes = { open: openDetail, play: playDetail };

// Library sorts and filters. A sort's natural direction is the one a fresh sort starts in.
/** @type {import("./registry.js").SortEntry[]} */
const sorts = [
  { key: 'titleSort', label: 'A–Z', natural: 'asc' },
  { key: 'addedAt', label: 'Recently added', natural: 'desc' },
  { key: 'originallyAvailableAt', label: 'Release date', natural: 'desc' },
  { key: 'rating', label: 'Critic rating', natural: 'desc' },
];
/** @type {import("./registry.js").FilterEntry[]} */
const filters = [
  { id: 'unwatched', label: 'Unwatched only', kind: 'flag' },
  { id: 'genre', label: 'Genre', kind: 'value' },
  { id: 'contentRating', label: 'Content rating', kind: 'value' },
  { id: 'collection', label: 'Collection', kind: 'value' },
];
// For a show, Plex's unwatched filter keeps the shows with an episode left to watch.
const showFilters = filters.map(f => (f.id === 'unwatched' ? { ...f, label: 'Unwatched episodes left' } : f));

/** @type {import('./registry.js').Feature} */
export const moviesTv = {
  id: 'movies-tv',
  sections: {
    movie: { itemType: 1, noun: 'movies', nounOne: 'movie', kind: 'grid', screen: 'library', sorts, filters },
    show: { itemType: 2, noun: 'shows', nounOne: 'show', kind: 'grid', screen: 'library', sorts, filters: showFilters },
  },
  hubTypes: ['movie', 'show', 'episode', 'season', 'mixed', 'clip'],
  types: {
    episode: {
      ...routes,
      rowKind: 'episode',
      metaLead(item) {
        const parts = [episodeLabel(item)];
        if (item.originallyAvailableAt) parts.push(item.originallyAvailableAt.slice(0, 4));
        return parts;
      },
      art(item, kind) {
        if (isBackdrop(kind)) return item.grandparentArt || item.art || '';
        if (isLandscape(kind)) return item.thumb || item.art || '';
        return item.grandparentThumb || item.parentThumb || item.thumb || '';
      },
      title: (item, kind) => (kind === 'episode' ? item.title : item.grandparentTitle || item.title),
      subtitle(item, kind) {
        if (kind === 'episode') return episodeLabel(item) + (item.duration ? '  ·  ' + Math.round(item.duration / 60000) + 'm' : '');
        return episodeLabel(item) + (kind === 'detail' ? '   ' : '  ') + item.title;
      },
    },
    season: {
      ...showRoutes,
      rowKind: 'poster',
      art(item, kind) {
        if (isBackdrop(kind)) return item.grandparentArt || item.art || '';
        if (isLandscape(kind)) return defaultArt(item, kind);
        return item.thumb || item.parentThumb || '';
      },
      subtitle: (item, kind) => (kind === 'detail' ? item.tagline || '' : item.leafCount ? item.leafCount + ' episodes' : ''),
      badge: item => (item.leafCount ? unwatchedCount(item) : watchedBadge(item)),
    },
    show: {
      ...showRoutes,
      rowKind: 'poster',
      metaExtent: item => (item.childCount ? item.childCount + (item.childCount === 1 ? ' season' : ' seasons') : ''),
      badge: item => (item.leafCount ? unwatchedCount(item) : ''),
    },
    movie: { ...routes, rowKind: 'poster' },
    clip: { rowKind: 'poster', open: item => playPlayer(item), play: playPlayer },
  },
};
