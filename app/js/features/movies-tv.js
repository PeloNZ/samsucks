// Movies & TV: the first feature module. Pure data and pure functions; imports no screen, router, session or DOM.
import { episodeLabel } from '../util/format.js';
import { defaultArt, isBackdrop, isLandscape, unwatchedCount, watchedBadge } from '../util/present-fields.js';

/** @type {import('./registry.js').Feature} */
export const moviesTv = {
  id: 'movies-tv',
  types: {
    episode: {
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
      art(item, kind) {
        if (isBackdrop(kind)) return item.grandparentArt || item.art || '';
        if (isLandscape(kind)) return defaultArt(item, kind);
        return item.thumb || item.parentThumb || '';
      },
      subtitle: (item, kind) => (kind === 'detail' ? item.tagline || '' : item.leafCount ? item.leafCount + ' episodes' : ''),
      badge: item => (item.leafCount ? unwatchedCount(item) : watchedBadge(item)),
    },
    show: {
      badge: item => (item.leafCount ? unwatchedCount(item) : ''),
    },
    movie: {},
    clip: {},
  },
};
