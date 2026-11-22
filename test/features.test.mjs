import assert from 'node:assert/strict';
import { test } from 'node:test';
import { registry } from '../app/js/features/index.js';

test('the build holds Movies & TV and no other feature', () => {
  assert.deepEqual(
    registry.features.map(f => f.id),
    ['movies-tv'],
  );
});

test('Movies & TV declares movie, show, season, episode and clip', () => {
  for (const type of ['movie', 'show', 'season', 'episode', 'clip']) assert.notEqual(registry.type(type), null, type);
  assert.equal(registry.type('artist'), null);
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

test('Movies & TV shows movie and show sections and hides artist and photo', () => {
  for (const type of ['movie', 'show']) assert.equal(registry.acceptsSection({ type }), true, type);
  for (const type of ['artist', 'photo']) assert.equal(registry.acceptsSection({ type }), false, type);
});

test('Movies & TV shows the six video hub types and hides artist', () => {
  for (const type of ['movie', 'show', 'episode', 'season', 'mixed', 'clip']) assert.equal(registry.acceptsHub({ type }), true, type);
  assert.equal(registry.acceptsHub({ type: 'artist' }), false);
});
