import assert from 'node:assert/strict';
import { test } from 'node:test';

const { screenFor, libraryRoute, itemRoute } = await import('../app/js/nav.js');
const { createRegistry } = await import('../app/js/features/registry.js');

test('a library route names the screen id of the section entry', () => {
  const photos = createRegistry([
    { id: 'photos', sections: { photo: { itemType: 13, noun: 'photos', nounOne: 'photo', kind: 'grid', screen: 'photo-library' } } },
  ]);
  const section = { type: 'photo', key: '4' };
  const route = libraryRoute(section, photos);
  assert.equal(route.screen, 'photo-library');
  assert.equal(route.item, section);
});

test('a section with no entry has no library route', () => {
  assert.equal(libraryRoute({ type: 'artist' }, createRegistry([])), null);
});

test('a route builds the screen its id names, from the item and options', () => {
  const item = { type: 'show', ratingKey: '1' };
  const table = { detail: (it, opts) => ({ built: 'detail', it, opts }) };
  const screen = screenFor({ screen: 'detail', item, opts: { autoplay: true } }, table);
  assert.deepEqual(screen, { built: 'detail', it: item, opts: { autoplay: true } });
});

test('an unknown screen id logs a warning and builds nothing', t => {
  const warn = t.mock.method(console, 'warn', () => {});
  assert.equal(screenFor({ screen: 'photos', item: {} }, { detail: () => ({}) }), null);
  assert.equal(warn.mock.callCount(), 1);
  assert.match(String(warn.mock.calls[0].arguments[0]), /photos/);
});

test('no route builds nothing and does not throw', () => {
  assert.equal(screenFor(null, {}), null);
});

const photos = createRegistry([
  {
    id: 'photos',
    types: {
      photo: { open: item => ({ screen: 'detail', item }) },
      clip: { open: item => ({ screen: 'detail', item }), play: (item, opts) => ({ screen: 'player', item, opts }) },
    },
  },
]);

test('an item route is the route its type entry gives for Enter or Play', () => {
  const clip = { type: 'clip' };
  assert.deepEqual(itemRoute(clip, 'open', undefined, photos), { screen: 'detail', item: clip });
  assert.deepEqual(itemRoute(clip, 'play', { resume: true }, photos), { screen: 'player', item: clip, opts: { resume: true } });
});

test('an item type with no entry logs a warning naming the type and has no route', t => {
  const warn = t.mock.method(console, 'warn', () => {});
  assert.equal(itemRoute({ type: 'artist' }, 'open', undefined, photos), null);
  assert.equal(warn.mock.callCount(), 1);
  assert.match(String(warn.mock.calls[0].arguments[0]), /artist/);
});

test('an item type with no play logs a warning naming the type and has no route', t => {
  const warn = t.mock.method(console, 'warn', () => {});
  assert.equal(itemRoute({ type: 'photo' }, 'play', undefined, photos), null);
  assert.equal(warn.mock.callCount(), 1);
  assert.match(String(warn.mock.calls[0].arguments[0]), /photo/);
});
