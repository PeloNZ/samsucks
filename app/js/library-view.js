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
  const sort = sortsOf(view.type, reg).find(s => s.key === view.sort);
  const params = { sort: !view.desc ? view.sort : sort && sort.descKey ? sort.descKey : view.sort + ':desc' };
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

/** The saved shape of a view; `restoreView` reads it back. */
export function saveView(view) {
  return { v: 1, sort: view.sort, desc: view.desc, filters: view.filters };
}

/** The view a saved shape holds, or the default view when the shape is stale or malformed. */
export function restoreView(saved, type, reg = registry) {
  const fallback = defaultView(type, reg);
  if (!saved || typeof saved !== 'object' || saved.v !== 1) return fallback;
  if (!sortsOf(type, reg).some(s => s.key === saved.sort) || typeof saved.desc !== 'boolean') return fallback;
  if (!saved.filters || typeof saved.filters !== 'object') return fallback;
  const filters = {};
  for (const [id, value] of Object.entries(saved.filters)) {
    const f = filtersOf(type, reg).find(x => x.id === id);
    if (!f) return fallback;
    if (f.kind === 'flag' ? value !== true : !value || typeof value.key !== 'string' || typeof value.title !== 'string') return fallback;
    filters[id] = f.kind === 'flag' ? true : { key: value.key, title: value.title };
  }
  return { type, sort: saved.sort, desc: saved.desc, filters };
}

/** The view with the direction reversed. */
export function flipDirection(view) {
  return { ...view, desc: !view.desc };
}

/** The view on the next sort, in that sort's natural direction. The last sort wraps to the first. */
export function cycleSort(view, reg = registry) {
  const sorts = sortsOf(view.type, reg);
  if (!sorts.length) return view;
  const next = sorts[(sorts.findIndex(s => s.key === view.sort) + 1) % sorts.length];
  return { ...view, sort: next.key, desc: next.natural === 'desc' };
}

/** The view with one filter set to a value (or `true` for a flag); `null` or `false` clears it. */
export function setFilter(view, id, value) {
  const filters = { ...view.filters };
  if (value) filters[id] = value;
  else delete filters[id];
  return { ...view, filters };
}

/** The view with every filter off. */
export function clearFilters(view) {
  return { ...view, filters: {} };
}

/** True when two filter sets hold the same value for every id. Key order does not count; two values match when both are `true` or share a `key`. */
export function sameFilters(a, b) {
  const sameValue = (x, y) => (x === true || y === true ? x === y : !!x && !!y && x.key === y.key);
  const ids = Object.keys(a);
  return ids.length === Object.keys(b).length && ids.every(id => id in b && sameValue(a[id], b[id]));
}

/** True when CH jumps by letter: A–Z ascending with no filter on. Every other state jumps by page. */
export function canJumpByLetter(view, reg = registry) {
  const first = sortsOf(view.type, reg)[0];
  return !!first && view.sort === first.key && !view.desc && first.natural === 'asc' && !Object.keys(view.filters).length;
}

/**
 * The view without the saved values that a server list no longer holds.
 * @param {View} view
 * @param {Record<string, FilterValue[]>} lists  Server value list by filter id; a filter with no list stays.
 */
export function dropMissing(view, lists) {
  const filters = {};
  for (const [id, value] of Object.entries(view.filters)) {
    const list = lists[id];
    if (value !== true && list && !list.some(v => v.key === value.key)) continue;
    filters[id] = value;
  }
  return { ...view, filters };
}
