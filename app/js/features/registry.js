// The feature registry: built once from an ordered list of feature modules.
// Pure: no DOM, no session, no global. A clash between two features throws at build time.

/**
 * @typedef {object} Route
 * @property {string} screen   Screen id; navigation holds the table from id to screen.
 * @property {any} item
 * @property {Record<string, any>} [opts]
 */

/**
 * What a feature says about one item type. Later tickets add rowKind.
 * @typedef {object} TypeEntry
 * @property {(item: any, kind: string) => string} [art]       Plex image path
 * @property {(item: any, kind: string) => string} [title]
 * @property {(item: any, kind: string) => string} [subtitle]
 * @property {(item: any) => string} [badge]
 * @property {(item: any) => Route | null} open           Route for Enter.
 * @property {(item: any, opts?: Record<string, any>) => Route | null} [play]  Route for Play.
 */

/**
 * @typedef {object} Feature
 * @property {string} id
 * @property {Record<string, TypeEntry>} [types]  Item types this feature declares, by Plex item type.
 * @property {Record<string, object>} [sections]  Plex section types this feature shows (keys; values are reserved for section entries).
 * @property {string[]} [hubTypes]               Plex hub types this feature shows.
 */

/**
 * @typedef {object} Registry
 * @property {Feature[]} features                  In list order.
 * @property {(itemType: string) => TypeEntry | null} type
 * @property {(dir: {type: string}) => boolean} acceptsSection
 * @property {(hub: {type: string}) => boolean} acceptsHub
 */

/**
 * @param {Feature[]} features
 * @returns {Registry}
 */
export function createRegistry(features) {
  /** @type {Map<string, {owner: string, entry: TypeEntry}>} */
  const types = new Map();
  for (const feature of features) {
    for (const [name, entry] of Object.entries(feature.types || {})) {
      const taken = types.get(name);
      if (taken) throw new Error(`Item type "${name}" is declared by both "${taken.owner}" and "${feature.id}"`);
      types.set(name, { owner: feature.id, entry });
    }
  }
  /** @type {Map<string, string>} */
  const sections = new Map();
  /** @type {Map<string, string>} */
  const hubTypes = new Map();
  for (const feature of features) {
    for (const name of Object.keys(feature.sections || {})) claim(sections, 'Section type', name, feature.id);
    for (const name of feature.hubTypes || []) claim(hubTypes, 'Hub type', name, feature.id);
  }
  return {
    features,
    acceptsSection: dir => sections.has(dir.type),
    acceptsHub: hub => hubTypes.has(hub.type),
    type: itemType => (types.get(itemType) || { entry: null }).entry,
  };
}

/** Record that a feature owns a name; throw when another feature owns it already. */
function claim(owners, label, name, id) {
  const taken = owners.get(name);
  if (taken) throw new Error(`${label} "${name}" is declared by both "${taken}" and "${id}"`);
  owners.set(name, id);
}
