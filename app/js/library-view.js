// The view state of one library: sort field, direction and filters.
// Pure: no DOM, storage or network. A section type declares its sorts and filters on its registry entry.
import { registry } from './features/index.js';

/**
 * @typedef {object} FilterValue
 * @property {string} key    Value sent to Plex.
 * @property {string} title  Label shown to the viewer.
 */

/**
 * @typedef {object} View
 * @property {string} type    Section type; the registry entry holds its sorts and filters.
 * @property {string} sort    Plex sort field.
 * @property {boolean} desc
 * @property {Record<string, true | FilterValue>} filters  Active filters by id; a missing id is off.
 */

/** Prefix of every store key; sign-out removes entries by it. */
export const VIEW_KEY_PREFIX = 'lib.';

const sortsOf = (type, reg) => (reg.section({ type }) || {}).sorts || [];
const filtersOf = (type, reg) => (reg.section({ type }) || {}).filters || [];

/** The view a section starts in: its first sort, in that sort's natural direction, no filter. */
export function defaultView(type, reg = registry) {
  const first = sortsOf(type, reg)[0];
  return { type, sort: first ? first.key : '', desc: first ? first.natural === 'desc' : false, filters: {} };
}

/** Plex query parameters for an items request. */
export function viewParams(view, reg = registry) {
  const params = { sort: view.desc ? view.sort + ':desc' : view.sort };
  for (const f of filtersOf(view.type, reg)) {
    const value = view.filters[f.id];
    if (value) params[f.id] = f.kind === 'flag' ? '1' : value.key;
  }
  return params;
}

/** The header sort label, such as "Rating ▼", and the labels of the active filters. */
export function viewLabels(view, reg = registry) {
  const sort = sortsOf(view.type, reg).find(s => s.key === view.sort);
  const filters = [];
  for (const f of filtersOf(view.type, reg)) {
    const value = view.filters[f.id];
    if (value) filters.push(f.kind === 'flag' ? f.label : value.title);
  }
  return { sort: (sort ? sort.label : view.sort) + (view.desc ? ' ▼' : ' ▲'), filters };
}

/** Store key for one Home user, server and section. */
export function viewKey({ userId, serverId, sectionKey }) {
  return `${VIEW_KEY_PREFIX}${userId}.${serverId}.${sectionKey}`;
}
