import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRegistry } from '../app/js/features/registry.js';

const art = () => '/x';
const video = { id: 'video', types: { movie: { art }, clip: {} } };
const photos = { id: 'photos', types: { photo: { title: () => 'P' } } };

test('type() returns the declaring feature entry', () => {
  const registry = createRegistry([video, photos]);
  assert.equal(registry.type('movie').art, art);
  assert.equal(registry.type('photo').title({}, 'grid'), 'P');
});

test('type() returns null for an undeclared type', () => {
  assert.equal(createRegistry([video]).type('artist'), null);
});

test('features keep the list order', () => {
  assert.deepEqual(
    createRegistry([photos, video]).features.map(f => f.id),
    ['photos', 'video'],
  );
});

test('two features that declare the same item type throw, naming both ids and the type', () => {
  const clash = { id: 'other', types: { clip: {} } };
  assert.throws(
    () => createRegistry([video, clash]),
    e => ['video', 'other', 'clip'].every(word => e.message.includes(word)),
  );
});

test('a feature without types builds', () => {
  assert.equal(createRegistry([{ id: 'bare' }]).type('movie'), null);
});

const withSections = { id: 'video', sections: { movie: {}, show: {} }, hubTypes: ['movie', 'mixed'] };

test('acceptsSection is true for a declared section type and false for artist', () => {
  const registry = createRegistry([withSections]);
  assert.equal(registry.acceptsSection({ type: 'show' }), true);
  assert.equal(registry.acceptsSection({ type: 'artist' }), false);
});

test('section() returns the declared entry for a section type and null for an undeclared one', () => {
  const entry = { itemType: 9, noun: 'photos', nounOne: 'photo', kind: 'grid', screen: 'photos' };
  const registry = createRegistry([{ id: 'photos', sections: { photo: entry } }]);
  assert.equal(registry.section({ type: 'photo' }), entry);
  assert.equal(registry.section({ type: 'artist' }), null);
});

test('acceptsHub is true for a declared hub type and false for an undeclared one', () => {
  const registry = createRegistry([withSections]);
  assert.equal(registry.acceptsHub({ type: 'mixed' }), true);
  assert.equal(registry.acceptsHub({ type: 'artist' }), false);
});

test('two features that declare the same section type throw, naming both ids and the type', () => {
  const clash = { id: 'other', sections: { show: {} } };
  assert.throws(
    () => createRegistry([withSections, clash]),
    e => ['video', 'other', 'show'].every(word => e.message.includes(word)),
  );
});

test('two features that declare the same hub type throw, naming both ids and the type', () => {
  const clash = { id: 'other', hubTypes: ['mixed'] };
  assert.throws(
    () => createRegistry([withSections, clash]),
    e => ['video', 'other', 'mixed'].every(word => e.message.includes(word)),
  );
});

const albums = { id: 'music', kinds: { square: { w: 300, h: 300, cols: 5 } } };

test('kinds holds the four core kinds with their sizes', () => {
  const { kinds } = createRegistry([video]);
  assert.deepEqual(kinds.poster, { w: 220, h: 330 });
  assert.deepEqual(kinds.wide, { w: 400, h: 225 });
  assert.deepEqual(kinds.grid, { w: 216, h: 324 });
  assert.deepEqual(kinds.episode, { w: 384, h: 216 });
});

test('kinds adds a feature kind with its optional cols', () => {
  assert.deepEqual(createRegistry([albums]).kinds.square, { w: 300, h: 300, cols: 5 });
});

test('a feature that declares a core kind throws, naming its id and the kind', () => {
  const bad = { id: 'bad', kinds: { poster: { w: 1, h: 1 } } };
  assert.throws(
    () => createRegistry([bad]),
    e => ['bad', 'poster'].every(word => e.message.includes(word)),
  );
});

test('two features that declare the same tile kind throw, naming both ids and the kind', () => {
  const clash = { id: 'photos', kinds: { square: { w: 200, h: 200 } } };
  assert.throws(
    () => createRegistry([albums, clash]),
    e => ['music', 'photos', 'square'].every(word => e.message.includes(word)),
  );
});

const keyA = { name: 'MediaTrackNext', code: 10233, action: 'next' };
const keyB = { name: 'MediaTrackPrevious', code: 10232, action: 'prev' };

test('keys holds every feature key in list order and is empty without keys', () => {
  const registry = createRegistry([{ id: 'music', keys: [keyA] }, { id: 'bare' }, { id: 'photos', keys: [keyB] }]);
  assert.deepEqual(registry.keys, [keyA, keyB]);
  assert.deepEqual(createRegistry([{ id: 'bare' }]).keys, []);
});

test('onKey stops at the first handler that returns true', () => {
  const calls = [];
  const handler = (id, result) => x => {
    calls.push(`${id}:${x}`);
    return result;
  };
  const registry = createRegistry([
    { id: 'a', onKey: handler('a', false) },
    { id: 'b', onKey: handler('b', true) },
    { id: 'c', onKey: handler('c', true) },
  ]);
  assert.equal(registry.onKey('next'), true);
  assert.deepEqual(calls, ['a:next', 'b:next']);
});

test('onKey returns false when no handler returns true and when no feature has a handler', () => {
  assert.equal(createRegistry([{ id: 'a', onKey: () => false }]).onKey('next'), false);
  assert.equal(createRegistry([{ id: 'bare' }]).onKey('next'), false);
});

test('movie and show sections declare four sorts and four filters', async () => {
  const { registry } = await import('../app/js/features/index.js');
  for (const type of ['movie', 'show']) {
    const entry = registry.section({ type });
    assert.deepEqual(
      entry.sorts.map(s => [s.key, s.label, s.natural]),
      [
        ['titleSort', 'A–Z', 'asc'],
        ['addedAt', 'Recently added', 'desc'],
        ['originallyAvailableAt', 'Release date', 'desc'],
        ['rating', 'Critic rating', 'desc'],
      ],
    );
    assert.deepEqual(
      entry.filters.map(f => [f.id, f.label, f.kind]),
      [
        ['unwatched', type === 'show' ? 'Unwatched episodes left' : 'Unwatched only', 'flag'],
        ['genre', 'Genre', 'value'],
        ['contentRating', 'Content rating', 'value'],
        ['collection', 'Collection', 'value'],
      ],
    );
  }
});

test('a section that declares the same sort key or filter id twice throws', () => {
  const sort = { key: 'titleSort', label: 'A', natural: 'asc' };
  const filter = { id: 'genre', label: 'Genre', kind: 'value' };
  assert.throws(
    () => createRegistry([{ id: 'x', sections: { movie: { sorts: [sort, sort] } } }]),
    e => ['x', 'movie', 'titleSort'].every(w => e.message.includes(w)),
  );
  assert.throws(
    () => createRegistry([{ id: 'x', sections: { movie: { filters: [filter, filter] } } }]),
    e => ['x', 'movie', 'genre'].every(w => e.message.includes(w)),
  );
});

test("a hub type in one feature's hubTypes and another's searchHubTypes is a clash", () => {
  assert.throws(
    () =>
      createRegistry([
        { id: 'a', hubTypes: ['album'] },
        { id: 'b', searchHubTypes: ['album'] },
      ]),
    /album/,
  );
});

test('a section entry can hold its sorts and filters per item type; a repeated sort key in one view throws', () => {
  const sorts = [{ key: 'titleSort', label: 'A–Z', natural: 'asc' }];
  const music = {
    id: 'm',
    sections: {
      artist: {
        itemType: 8,
        views: { 9: { sorts, filters: [] }, 8: { sorts: [...sorts, { key: 'addedAt', label: 'Added', natural: 'desc' }], filters: [] } },
      },
    },
  };
  const entry = createRegistry([music]).section({ type: 'artist' });
  assert.equal(entry.views[9].sorts.length, 1);
  assert.equal(entry.views[8].sorts.length, 2);
  const twice = { id: 'm', sections: { artist: { views: { 9: { sorts: [...sorts, ...sorts], filters: [] } } } } };
  assert.throws(() => createRegistry([twice]), /titleSort/);
  const sameFilter = {
    id: 'm',
    sections: {
      artist: {
        views: {
          8: {
            sorts,
            filters: [
              { id: 'genre', kind: 'value' },
              { id: 'genre', kind: 'value' },
            ],
          },
        },
      },
    },
  };
  assert.throws(() => createRegistry([sameFilter]), /genre/);
});
