import assert from 'node:assert/strict';
import { test } from 'node:test';
import { registry } from '../app/js/features/index.js';
import { present } from '../app/js/present.js';
import { isStation, isStationHub } from '../app/js/features/music.js';

// Shapes follow the Plex API for music items. Not yet checked against the user's server (ticket 01).
const artist = { type: 'artist', ratingKey: '10', title: 'Radiohead', thumb: '/a/thumb', art: '/a/art', childCount: 9 };
const album = {
  type: 'album',
  ratingKey: '20',
  title: 'OK Computer',
  parentTitle: 'Radiohead',
  year: 1997,
  thumb: '/al/thumb',
  parentThumb: '/a/thumb',
};
const track = {
  type: 'track',
  ratingKey: '30',
  title: 'Airbag',
  grandparentTitle: 'Radiohead',
  parentTitle: 'OK Computer',
  thumb: '/t/thumb',
  parentThumb: '/al/thumb',
  grandparentThumb: '/a/thumb',
};

test('the Music feature declares artist, album and track', () => {
  for (const type of ['artist', 'album', 'track']) assert.notEqual(registry.type(type), null, type);
});

test('artist, album and track are square tiles', () => {
  for (const type of ['artist', 'album', 'track']) assert.equal(registry.type(type).rowKind, 'square', type);
});

test('the square tile kind is 240 px, six per row', () => {
  assert.deepEqual(registry.kinds.square, { w: 240, h: 240, cols: 6 });
});

test('an artist section is a music screen on item type 8 and square tiles', () => {
  const entry = registry.section({ type: 'artist' });
  assert.equal(entry.itemType, 8);
  assert.equal(entry.kind, 'square');
  assert.equal(entry.screen, 'music');
  assert.equal(entry.noun, 'artists');
  assert.equal(entry.nounOne, 'artist');
});

test('art is the item cover; a track falls back to its album cover, then its artist', () => {
  assert.equal(registry.type('artist').art(artist, 'square'), '/a/thumb');
  assert.equal(registry.type('album').art(album, 'square'), '/al/thumb');
  assert.equal(registry.type('track').art(track, 'square'), '/t/thumb');
  assert.equal(registry.type('track').art({ ...track, thumb: undefined }, 'square'), '/al/thumb');
  assert.equal(registry.type('track').art({ ...track, thumb: undefined, parentThumb: undefined }, 'square'), '/a/thumb');
  assert.equal(registry.type('album').art({ type: 'album' }, 'square'), '');
});

test('a tile shows the item title, the cover and the subtitle', () => {
  assert.deepEqual(
    [artist, album, track].map(item => {
      const p = present(item, 'square');
      return [p.title, p.art, p.subtitle];
    }),
    [
      ['Radiohead', '/a/thumb', '9 albums'],
      ['OK Computer', '/al/thumb', 'Radiohead · 1997'],
      ['Airbag', '/t/thumb', 'Radiohead · OK Computer'],
    ],
  );
});

test('an album subtitle reads "Artist · year"; a missing part drops with its separator', () => {
  const sub = registry.type('album').subtitle;
  assert.equal(sub(album, 'square'), 'Radiohead · 1997');
  assert.equal(sub(album, 'grid'), 'Radiohead · 1997');
  assert.equal(sub({ ...album, year: undefined }, 'square'), 'Radiohead');
  assert.equal(sub({ ...album, parentTitle: undefined }, 'square'), '1997');
  assert.equal(sub({ type: 'album' }, 'square'), '');
});

test('an artist subtitle counts albums; a track subtitle reads "Artist · Album"', () => {
  const a = registry.type('artist').subtitle;
  assert.equal(a(artist, 'square'), '9 albums');
  assert.equal(a({ ...artist, childCount: 1 }, 'square'), '1 album');
  assert.equal(a({ ...artist, childCount: undefined }, 'square'), '');
  assert.equal(registry.type('track').subtitle(track, 'square'), 'Radiohead · OK Computer');
});

test('Enter on an artist or album names a screen id; playing is not built yet but the routes exist', () => {
  assert.deepEqual(registry.type('artist').open(artist), { screen: 'artist', item: artist });
  assert.deepEqual(registry.type('album').open(album), { screen: 'album', item: album });
  assert.deepEqual(registry.type('artist').play(artist), { screen: 'now-playing', item: artist, opts: {} });
  assert.deepEqual(registry.type('album').play(album, { shuffle: true }), { screen: 'now-playing', item: album, opts: { shuffle: true } });
});

test('Enter or Play on a track names the now-playing screen', () => {
  assert.deepEqual(registry.type('track').open(track), { screen: 'now-playing', item: track, opts: {} });
  assert.deepEqual(registry.type('track').play(track), { screen: 'now-playing', item: track, opts: {} });
});

const playlist = { type: 'playlist', ratingKey: '83597', title: 'Road trip', composite: '/playlists/83597/composite/1', leafCount: 3 };

test('a playlist is a square tile with its composite cover and a track count; Enter opens the playlist page', () => {
  const type = registry.type('playlist');
  assert.equal(type.rowKind, 'square');
  assert.equal(type.art(playlist, 'square'), '/playlists/83597/composite/1');
  assert.equal(type.subtitle(playlist, 'square'), '3 tracks');
  assert.equal(type.subtitle({ ...playlist, leafCount: 1 }, 'square'), '1 track');
  assert.equal(type.subtitle({ type: 'playlist' }, 'square'), '');
  assert.deepEqual(type.open(playlist), { screen: 'playlist', item: playlist });
});

// Which hub contexts are stations or mixes is unverified (ticket 01). The spec names `hub.music.stations`.
test('a hub whose context or identifier holds "station" or "mix" is a station hub', () => {
  assert.equal(isStationHub({ context: 'hub.music.stations' }), true);
  assert.equal(isStationHub({ hubIdentifier: 'music.stations' }), true);
  assert.equal(isStationHub({ context: 'hub.music.mixes' }), true);
  assert.equal(isStationHub({ hubIdentifier: 'music.mixbuilders' }), true);
});

test('hubs for recent, played and added music are not station hubs', () => {
  assert.equal(isStationHub({ context: 'hub.music.recent.added', hubIdentifier: 'music.recent.added' }), false);
  assert.equal(isStationHub({ context: 'hub.music.recent.played' }), false);
  assert.equal(isStationHub({}), false);
});

// A real radio station item (probe.md row 12): a smart audio playlist with `radio: "1"` and a station key.
const station = {
  key: '/library/sections/5/stations/1',
  type: 'playlist',
  title: 'Library Radio',
  playlistType: 'audio',
  smart: true,
  radio: '1',
};

test('a radio station is told apart from a playlist by radio "1"; anything else, a Mix Builder included, is not a station', () => {
  assert.equal(isStation(station), true);
  assert.equal(isStation(playlist), false);
  // No Mix Builder was seen on a real server (probe.md row 12); this one is invented: a smart playlist without radio.
  assert.equal(isStation({ ...station, radio: undefined, title: 'Mix Builder' }), false);
});

test('Enter on a station plays it as a station queue; Enter on a playlist still opens its page', () => {
  const type = registry.type('playlist');
  assert.deepEqual(type.open(station), { screen: 'now-playing', item: station, opts: { kind: 'station' } });
  assert.deepEqual(type.open(playlist), { screen: 'playlist', item: playlist });
});

test('Search accepts the artist, album and track hubs; the main Home still does not (Q15)', () => {
  for (const type of ['artist', 'album', 'track']) {
    assert.equal(registry.acceptsSearchHub({ type }), true, type);
    assert.equal(registry.acceptsHub({ type }), false, type);
  }
  assert.equal(registry.acceptsSearchHub({ type: 'movie' }), true);
  assert.equal(registry.acceptsSearchHub({ type: 'mood' }), false);
});

test('the music section offers its own sorts and filters for albums (9) and artists (8), from the server lists', () => {
  const { views } = registry.section({ type: 'artist' });
  assert.deepEqual(
    views[9].sorts.map(s => s.key),
    [
      'titleSort',
      'artist.titleSort,album.titleSort,album.index,album.id,album.originallyAvailableAt',
      'originallyAvailableAt',
      'addedAt',
      'lastViewedAt',
      'viewCount',
      'userRating',
    ],
  );
  assert.deepEqual(
    views[8].sorts.map(s => s.key),
    ['titleSort', 'addedAt', 'lastViewedAt', 'viewCount'],
  );
  assert.deepEqual(
    views[9].filters.map(f => f.id),
    ['genre', 'style', 'mood', 'decade'],
  );
  assert.deepEqual(
    views[8].filters.map(f => f.id),
    ['genre', 'style', 'mood', 'country'],
  );
  assert.ok([...views[9].filters, ...views[8].filters].every(f => f.kind === 'value'));
  assert.equal(registry.section({ type: 'movie' }).views, undefined);
});
