// Splits an artist's albums into the artist page's album type tabs.
// The server's format and subformat tag ids differ per server: they are read, never assumed.

const TABS = [
  { id: 'albums', label: 'Albums' },
  { id: 'singles', label: 'Singles and EPs' },
  { id: 'live', label: 'Live' },
  { id: 'compilations', label: 'Compilations' },
  { id: 'other', label: 'Other' },
];
const FORMAT_TAB = { Single: 'singles', EP: 'singles' };
const SUBFORMAT_TAB = { Live: 'live', Compilation: 'compilations' }; // any other subformat is Other
const SUBFORMAT_ORDER = ['live', 'compilations', 'other'];

/**
 * The artist's albums, split by type: one albums call, then the format and subformat tags and their albums. Only tabs that hold albums come back, in tab order.
 * @param {import('../plex/server.js').Server} server
 * @param {string|number} section
 * @param {string|number} artistKey
 * @returns {Promise<{ albums: any[], tabs: { id: string, label: string, items: any[] }[] }>}
 */
export async function loadAlbumTabs(server, section, artistKey) {
  const [albums, byTab] = await Promise.all([server.artistAlbums(section, artistKey), loadTypes(server, section, artistKey)]);
  const items = {};
  for (const album of albums) {
    const id = byTab.get(String(album.ratingKey)) || 'albums';
    if (!items[id]) items[id] = [];
    items[id].push(album);
  }
  return { albums, tabs: TABS.filter(t => items[t.id]).map(t => ({ ...t, items: items[t.id] })) };
}

/** Maps each album key that has a format or subformat tag to its tab id. A failed tag call gives no tags, so its albums stay under Albums. */
async function loadTypes(server, section, artistKey) {
  const [formats, subformats] = await Promise.all([
    server.filterValues(section, 'format', 9).catch(() => []),
    server.filterValues(section, 'subformat', 9).catch(() => []),
  ]);
  const albumsOf = (tag, id) =>
    server
      .artistAlbums(section, artistKey, tag)
      .catch(() => [])
      .then(list => ({ id, list }));
  const [byFormat, bySubformat] = await Promise.all([
    Promise.all(formats.filter(f => FORMAT_TAB[f.title]).map(f => albumsOf({ format: f.key }, FORMAT_TAB[f.title]))),
    Promise.all(subformats.map(s => albumsOf({ subformat: s.key }, SUBFORMAT_TAB[s.title] || 'other'))),
  ]);
  // Later claims win: subformats beat formats, and Live beats Compilations beats Other.
  bySubformat.sort((a, b) => SUBFORMAT_ORDER.indexOf(b.id) - SUBFORMAT_ORDER.indexOf(a.id));
  const byTab = new Map();
  for (const { id, list } of byFormat.concat(bySubformat)) for (const album of list) byTab.set(String(album.ratingKey), id);
  return byTab;
}
