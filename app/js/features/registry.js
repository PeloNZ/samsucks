// The feature registry: built once from an ordered list of feature modules.
// Pure: no DOM, no session, no global. A clash between two features throws at build time.

/**
 * @typedef {object} Route
 * @property {string} screen   Screen id; navigation holds the table from id to screen.
 * @property {any} item
 * @property {Record<string, any>} [opts]
 */

/** @typedef {{ bg: string, symbol: string, color: string }} Look  A flat colour, and the name of a `materialPaths` entry in `ui/icons.js` drawn in `color`. */

/**
 * What a feature says about one item type.
 * @typedef {object} TypeEntry
 * @property {(item: any, kind: string) => string} [art]       Plex image path
 * @property {(item: any, kind: string) => string} [title]
 * @property {(item: any, kind: string) => string} [subtitle]
 * @property {(item: any) => string} [badge]
 * @property {(item: any) => Look | null} [look]  Art the app draws when the item has no image.
 * @property {(item: any) => Array<string|number>} [metaLead]  Leading parts of the meta line; default is the year.
 * @property {(item: any) => string} [metaExtent]  Size part of the meta line, such as "6 seasons"; default is the duration.
 * @property {string} [rowKind]                         Tile kind of a search row whose hub has this type; default `poster`.
 * @property {(item: any) => Route | null} open          Route for Enter.
 * @property {(item: any, opts?: Record<string, any>) => Route | null} [play]  Route for Play.
 */

/**
 * What a feature says about one section type.
 * @typedef {object} SectionEntry
 * @property {number | null} itemType  Plex item type number sent with library queries.
 * @property {string} noun             Plural count noun: "N movies".
 * @property {string} nounOne          Singular count noun, used when N is 1: "1 movie".
 * @property {string} kind             Tile kind of the library grid.
 * @property {string} screen           Library screen id; navigation holds the table.
 * @property {SortEntry[]} [sorts]     Sorts the library offers, in cycle order.
 * @property {FilterEntry[]} [filters] Filters the library offers, in panel order; none means no filter key.
 * @property {Record<number, { sorts: SortEntry[], filters: FilterEntry[] }>} [views]  Sorts and filters per listed item
 *   type, for a section that lists more than one (Music: albums 9, artists 8). Each one is a separate library.
 */

/**
 * @typedef {object} SortEntry
 * @property {string} key      Plex sort field; the query sends it bare for ascending and as `key:desc` for descending.
 * @property {string} [descKey] The descending form when it is not `key:desc` (a compound sort, probe.md).
 * @property {string} label
 * @property {'asc'|'desc'} natural  Direction a fresh sort starts in.
 */

/**
 * @typedef {object} FilterEntry
 * @property {string} id     Plex query parameter name.
 * @property {string} label
 * @property {'flag'|'value'} kind  `flag` is on or off (sent as 1); `value` is one value from a server list.
 */

/**
 * A tile size in CSS pixels; images are requested at exactly this size.
 * @typedef {object} TileKind
 * @property {number} w
 * @property {number} h
 * @property {number} [cols]  Grid columns for a grid of this kind.
 */

/** @type {Record<string, TileKind>} Fixed: a feature cannot redeclare these. */
const CORE_KINDS = {
  poster: { w: 220, h: 330 },
  wide: { w: 400, h: 225 },
  grid: { w: 216, h: 324 },
  episode: { w: 384, h: 216 },
};

/**
 * @typedef {object} Feature
 * @property {string} id
 * @property {Record<string, TileKind>} [kinds]   Tile kinds this feature adds, by kind name.
 * @property {Record<string, TypeEntry>} [types]  Item types this feature declares, by Plex item type.
 * @property {Record<string, SectionEntry>} [sections]  Plex section types this feature shows, by section type.
 * @property {string[]} [hubTypes]               Plex hub types this feature shows on the main Home and in Search.
 * @property {string[]} [searchHubTypes]         Plex hub types this feature shows in Search only.
 * @property {RemoteKey[]} [keys]                Extra remote keys to register and map.
 * @property {(action: string) => boolean} [onKey]  Global key handler; runs when the top screen does not take the key. Return true when it took the key.
 */

/**
 * An extra remote key.
 * @typedef {object} RemoteKey
 * @property {string} name    Tizen key name, as `tvinputdevice.registerKey` takes it.
 * @property {number} code    keyCode the key sends.
 * @property {string} action  Action the key maps to.
 */

/**
 * @typedef {object} Registry
 * @property {Feature[]} features                  In list order.
 * @property {Record<string, TileKind>} kinds      Core kinds plus feature kinds.
 * @property {(itemType: string) => TypeEntry | null} type
 * @property {(dir: {type: string}) => boolean} acceptsSection
 * @property {(dir: {type: string}) => SectionEntry | null} section
 * @property {(itemType: number) => { type: string, entry: SectionEntry } | null} sectionWithView  The section type that lists one item type, such as Music for 8 and 9.
 * @property {(hub: {type: string}) => boolean} acceptsHub        For the main Home.
 * @property {(hub: {type: string}) => boolean} acceptsSearchHub  For Search: `hubTypes` and `searchHubTypes`.
 * @property {RemoteKey[]} keys                    All features' extra remote keys, in list order.
 * @property {(action: string) => boolean} onKey   Feature handlers in list order; the first true wins.
 */

/**
 * @param {Feature[]} features
 * @returns {Registry}
 */
export function createRegistry(features) {
  /** @type {Map<string, string>} */
  const typeOwners = new Map();
  /** @type {Map<string, TypeEntry>} */
  const types = new Map();
  for (const feature of features) {
    for (const [name, entry] of Object.entries(feature.types || {})) {
      claim(typeOwners, 'Item type', name, feature.id);
      types.set(name, entry);
    }
  }
  /** @type {Map<string, string>} */
  const sectionOwners = new Map();
  /** @type {Map<string, SectionEntry>} */
  const sections = new Map();
  /** @type {Map<string, string>} */
  const hubTypes = new Map();
  /** @type {Map<string, string>} */
  const searchHubTypes = new Map();
  for (const feature of features) {
    for (const [name, entry] of Object.entries(feature.sections || {})) {
      claim(sectionOwners, 'Section type', name, feature.id);
      const own = `feature "${feature.id}" section "${name}"`;
      /** @type {[string, { sorts?: SortEntry[], filters?: FilterEntry[] }][]} */
      const lists = [
        [own, entry],
        ...Object.entries(entry.views || {}).map(([t, v]) => /** @type {[string, any]} */ ([own + ' type ' + t, v])),
      ];
      for (const [where, view] of lists) {
        unique(
          (view.sorts || []).map(s => s.key),
          'Sort key',
          where,
        );
        unique(
          (view.filters || []).map(f => f.id),
          'Filter id',
          where,
        );
      }
      sections.set(name, entry);
    }
    for (const name of feature.hubTypes || []) {
      claim(hubTypes, 'Hub type', name, feature.id);
      if (searchHubTypes.has(name))
        throw new Error(`Hub type "${name}" is declared by both "${searchHubTypes.get(name)}" and "${feature.id}"`);
    }
    for (const name of feature.searchHubTypes || []) {
      claim(searchHubTypes, 'Search hub type', name, feature.id);
      if (hubTypes.has(name)) throw new Error(`Hub type "${name}" is declared by both "${hubTypes.get(name)}" and "${feature.id}"`);
    }
  }
  /** @type {Record<string, TileKind>} */
  const kinds = { ...CORE_KINDS };
  /** @type {Map<string, string>} */
  const kindOwners = new Map();
  for (const feature of features) {
    for (const [name, size] of Object.entries(feature.kinds || {})) {
      if (name in CORE_KINDS) throw new Error(`Tile kind "${name}" is a core kind; feature "${feature.id}" cannot declare it`);
      claim(kindOwners, 'Tile kind', name, feature.id);
      kinds[name] = size;
    }
  }
  /** @type {RemoteKey[]} */
  const keys = [];
  for (const feature of features) keys.push(...(feature.keys || []));
  return {
    features,
    kinds,
    keys,
    onKey: action => features.some(feature => (feature.onKey ? feature.onKey(action) === true : false)),
    acceptsSection: dir => sections.has(dir.type),
    section: dir => sections.get(dir.type) || null,
    sectionWithView: itemType => {
      for (const [type, entry] of sections) if (entry.views && entry.views[itemType]) return { type, entry };
      return null;
    },
    acceptsHub: hub => hubTypes.has(hub.type),
    acceptsSearchHub: hub => hubTypes.has(hub.type) || searchHubTypes.has(hub.type),
    type: itemType => types.get(itemType) || null,
  };
}

/** Record that a feature owns a name; throw when another feature owns it already. */
function claim(owners, label, name, id) {
  const taken = owners.get(name);
  if (taken) throw new Error(`${label} "${name}" is declared by both "${taken}" and "${id}"`);
  owners.set(name, id);
}

/** Throw when a list repeats a name. */
function unique(names, label, where) {
  const seen = new Set();
  for (const name of names) {
    if (seen.has(name)) throw new Error(`${label} "${name}" is declared twice in ${where}`);
    seen.add(name);
  }
}
