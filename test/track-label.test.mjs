import assert from 'node:assert/strict';
import { test } from 'node:test';
import { trackLabel } from '../app/js/util/format.js';

const track = (index, parentIndex = 1) => ({ index, parentIndex });

test('a one-disc album labels each track with its own number', () => {
  assert.deepEqual(
    [1, 2, 3].map(n => trackLabel(track(n), 'album', false)),
    ['1', '2', '3'],
  );
});

test('a multi-disc album labels disc and two-digit track', () => {
  const labels = [track(1, 1), track(2, 1), track(3, 1), track(1, 2), track(2, 2), track(3, 2)].map(t => trackLabel(t, 'album', true));
  assert.deepEqual(labels, ['1-01', '1-02', '1-03', '2-01', '2-02', '2-03']);
});

test('a shuffled album keeps each track its own number', () => {
  assert.deepEqual(
    [track(3), track(1), track(2)].map(t => trackLabel(t, 'album', false)),
    ['3', '1', '2'],
  );
});

test('a non-album queue labels by list position, which the caller passes as the fallback', () => {
  assert.deepEqual(
    [0, 1, 2].map(i => trackLabel(track(9), 'playlist', false, i + 1)),
    ['1', '2', '3'],
  );
});

test('an album item without index has an empty label', () => {
  assert.equal(trackLabel({}, 'album', false), '');
  assert.equal(trackLabel({}, 'album', true), '');
});
