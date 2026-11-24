import assert from 'node:assert/strict';
import { test } from 'node:test';
import { registry } from '../app/js/features/index.js';

test('the build holds Movies & TV, then Music', () => {
  assert.deepEqual(
    registry.features.map(f => f.id),
    ['movies-tv', 'music'],
  );
});

test('Movies & TV declares movie, show, season, episode and clip', () => {
  for (const type of ['movie', 'show', 'season', 'episode', 'clip']) assert.notEqual(registry.type(type), null, type);
  assert.equal(registry.type('photo'), null);
});

test('open on a clip gives the player route', () => {
  const clip = { type: 'clip', ratingKey: '9' };
  assert.deepEqual(registry.type('clip').open(clip), { screen: 'player', item: clip, opts: {} });
});

test('play on a show or a season gives the detail route with autoplay', () => {
  for (const type of ['show', 'season']) {
    const item = { type, ratingKey: '1' };
    assert.deepEqual(registry.type(type).play(item), { screen: 'detail', item, opts: { autoplay: true } }, type);
  }
});

test('open on a movie gives the detail route', () => {
  const movie = { type: 'movie', ratingKey: '2' };
  const route = registry.type('movie').open(movie);
  assert.equal(route.screen, 'detail');
  assert.equal(route.item, movie);
});

test('play on an episode gives the player route and passes the options', () => {
  const ep = { type: 'episode', ratingKey: '3' };
  assert.deepEqual(registry.type('episode').play(ep, { offset: 5000 }), { screen: 'player', item: ep, opts: { offset: 5000 } });
});

test('an episode on a poster tile shows its show title and art', () => {
  const entry = registry.type('episode');
  const item = { title: 'Pilot', grandparentTitle: 'Lost', grandparentThumb: '/show/thumb' };
  assert.equal(entry.title(item, 'poster'), 'Lost');
  assert.equal(entry.art(item, 'poster'), '/show/thumb');
});

test('the build shows movie, show and artist sections and hides photo', () => {
  for (const type of ['movie', 'show', 'artist']) assert.equal(registry.acceptsSection({ type }), true, type);
  assert.equal(registry.acceptsSection({ type: 'photo' }), false);
});

test('the build shows the six video hub types and hides the music hub types for now', () => {
  for (const type of ['movie', 'show', 'episode', 'season', 'mixed', 'clip']) assert.equal(registry.acceptsHub({ type }), true, type);
  for (const type of ['artist', 'album', 'track']) assert.equal(registry.acceptsHub({ type }), false, type);
});

test('section({ type: show }) gives item type 2, noun shows, kind grid, screen library', () => {
  const { sorts, filters, ...rest } = registry.section({ type: 'show' });
  assert.deepEqual(rest, { itemType: 2, noun: 'shows', nounOne: 'show', kind: 'grid', screen: 'library' });
  assert.equal(sorts.length, 4);
  assert.equal(filters.length, 4);
});

test('section({ type: movie }) gives item type 1 and noun movies; a photo section gives null', () => {
  const entry = registry.section({ type: 'movie' });
  assert.equal(entry.itemType, 1);
  assert.equal(entry.noun, 'movies');
  assert.equal(entry.nounOne, 'movie');
  assert.equal(registry.section({ type: 'photo' }), null);
});

test('the episode type has the episode row kind; movie and show have poster', () => {
  assert.equal(registry.type('episode').rowKind, 'episode');
  assert.equal(registry.type('movie').rowKind, 'poster');
  assert.equal(registry.type('show').rowKind, 'poster');
});
