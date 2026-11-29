// What a view shows for a Plex item: art, logo, title, subtitle, meta, badge, progress.
// Pure: no DOM, no session. art and logo are Plex image paths; screens pick pixel sizes.
// Per-type overrides come from the feature registry; a feature module declares them.
import { registry } from './features/index.js';
import { duration } from './util/format.js';
import { defaultArt, isBackdrop, watchedBadge } from './util/present-fields.js';

/** @typedef {'poster'|'wide'|'grid'|'episode'|'hero'|'detail'} PresentKind */

/**
 * @typedef {object} Presentation
 * @property {string} art       Plex image path, not a URL. '' when none.
 * @property {import('./features/registry.js').Look | null} look  Art the app draws for an item with no image. null when none.
 * @property {string} logo      Plex clearLogo path. '' when none.
 * @property {string} title
 * @property {string} subtitle
 * @property {string} meta      The line under a title: "2019 · PG-13 · 2h 4m".
 * @property {string} badge     '' | unwatched count | '✓'
 * @property {number} progress  0 to 1
 */

/** @type {Required<Pick<import('./features/registry.js').TypeEntry, 'art' | 'title' | 'subtitle' | 'badge'>>} */
const DEFAULT = {
  art: defaultArt,
  title: item => item.title || '',
  subtitle: (item, kind) => (kind === 'detail' ? item.tagline || '' : item.year ? String(item.year) : ''),
  badge: watchedBadge,
};

function metaLine(item, type) {
  const parts = type.metaLead ? type.metaLead(item) : item.year ? [item.year] : [];
  if (item.contentRating) parts.push(item.contentRating);
  const extent = (type.metaExtent && type.metaExtent(item)) || (item.duration ? duration(item.duration) : '');
  if (extent) parts.push(extent);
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
  const type = /** @type {import('./features/registry.js').TypeEntry} */ (registry.type(item.type) || {});
  const field = name => (type[name] || DEFAULT[name])(item, kind);
  const backdrop = isBackdrop(kind);
  const onTile = !backdrop;
  const art = field('art');
  return {
    art,
    look: !art && type.look ? type.look(item) : null,
    logo: backdrop ? clearLogo(item) : '',
    title: field('title'),
    subtitle: field('subtitle'),
    meta: backdrop || kind === 'grid' ? metaLine(item, type) : '',
    badge: onTile ? field('badge') : '',
    progress: onTile && item.viewOffset && item.duration ? Math.min(1, item.viewOffset / item.duration) : 0,
  };
}
