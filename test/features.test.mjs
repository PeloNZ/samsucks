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

test('an episode on a poster tile shows its show title and art', () => {
  const entry = registry.type('episode');
  const item = { title: 'Pilot', grandparentTitle: 'Lost', grandparentThumb: '/show/thumb' };
  assert.equal(entry.title(item, 'poster'), 'Lost');
  assert.equal(entry.art(item, 'poster'), '/show/thumb');
});
