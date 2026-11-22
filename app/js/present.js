// What a view shows for a Plex item: art, logo, title, subtitle, meta, badge, progress.
// Pure: no DOM, no session. art and logo are Plex image paths; screens pick pixel sizes.
// A new item type (track, album, photo) adds one entry to TYPES.
import { duration, episodeLabel } from './util/format.js';

/** @typedef {'poster'|'wide'|'grid'|'episode'|'hero'|'detail'} PresentKind */

/**
 * @typedef {object} Presentation
 * @property {string} art       Plex image path, not a URL. '' when none.
 * @property {string} logo      Plex clearLogo path. '' when none.
 * @property {string} title
 * @property {string} subtitle
 * @property {string} meta      The line under a title: "2019 · PG-13 · 2h 4m".
 * @property {string} badge     '' | unwatched count | '✓'
 * @property {number} progress  0 to 1
 */

/**
 * @typedef {object} TypeEntry
 * @property {(item: any, kind: PresentKind) => string} [art]
 * @property {(item: any, kind: PresentKind) => string} [title]
 * @property {(item: any, kind: PresentKind) => string} [subtitle]
 * @property {(item: any) => string} [badge]
 */

const isBackdrop = kind => kind === 'hero' || kind === 'detail';
const isLandscape = kind => kind === 'wide' || kind === 'episode';

const checkIfWatched = item => (item.viewCount && !item.viewOffset ? '✓' : '');
const unwatchedCount = item => {
  const left = item.leafCount - (item.viewedLeafCount || 0);
  return left > 0 ? String(left) : '✓';
};

/** @type {Required<TypeEntry>} */
const DEFAULT = {
  art(item, kind) {
    if (isBackdrop(kind)) return item.art || '';
    if (isLandscape(kind)) return item.art || item.thumb || '';
    return item.thumb || '';
  },
  title: item => item.title || '',
  subtitle: (item, kind) => (kind === 'detail' ? item.tagline || '' : item.year ? String(item.year) : ''),
  badge: checkIfWatched,
};

/** @type {Record<string, TypeEntry>} */
const TYPES = {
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
      if (isLandscape(kind)) return DEFAULT.art(item, kind);
      return item.thumb || item.parentThumb || '';
    },
    subtitle: (item, kind) => (kind === 'detail' ? item.tagline || '' : item.leafCount ? item.leafCount + ' episodes' : ''),
    badge: item => (item.leafCount ? unwatchedCount(item) : checkIfWatched(item)),
  },
  show: {
    badge: item => (item.leafCount ? unwatchedCount(item) : ''),
  },
  movie: {},
};

function metaLine(item) {
  const parts = [];
  if (item.type === 'episode') {
    parts.push(episodeLabel(item));
    if (item.originallyAvailableAt) parts.push(item.originallyAvailableAt.slice(0, 4));
  } else if (item.year) {
    parts.push(item.year);
  }
  if (item.contentRating) parts.push(item.contentRating);
  if (item.type === 'show' && item.childCount) parts.push(item.childCount + (item.childCount === 1 ? ' season' : ' seasons'));
  else if (item.duration) parts.push(duration(item.duration));
  if (item.audienceRating) parts.push('★ ' + Number(item.audienceRating).toFixed(1));
  return parts.join('  ·  ');
}

function clearLogo(item) {
  const img = (item.Image || []).find(i => i.type === 'clearLogo');
  return img ? img.url : '';
}

/**
 * @param {any} item Plex metadata
 * @param {PresentKind} kind
 * @returns {Presentation}
 */
export function present(item, kind) {
  const type = TYPES[item.type] || {};
  const field = name => (type[name] || DEFAULT[name])(item, kind);
  const backdrop = isBackdrop(kind);
  const onTile = !backdrop;
  return {
    art: field('art'),
    logo: backdrop ? clearLogo(item) : '',
    title: field('title'),
    subtitle: field('subtitle'),
    meta: backdrop || kind === 'grid' ? metaLine(item) : '',
    badge: onTile ? field('badge') : '',
    progress: onTile && item.viewOffset && item.duration ? Math.min(1, item.viewOffset / item.duration) : 0,
  };
}
