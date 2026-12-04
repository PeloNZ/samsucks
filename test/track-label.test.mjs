import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isMultiDisc, trackLabel } from '../app/js/util/format.js';

const track = (index, parentIndex = 1) => ({ index, parentIndex });

test('a one-disc album labels each track with its own number', () => {
  assert.deepEqual(
    [1, 2, 3].map(n => trackLabel(track(n), false)),
    ['1', '2', '3'],
  );
});

test('a multi-disc album labels disc and two-digit track', () => {
  const labels = [track(1, 1), track(2, 1), track(3, 1), track(1, 2), track(2, 2), track(3, 2)].map(t => trackLabel(t, true));
  assert.deepEqual(labels, ['1-01', '1-02', '1-03', '2-01', '2-02', '2-03']);
});

test('a multi-disc label needs no String.prototype.padStart, which Chromium 56 lacks', () => {
  const padStart = String.prototype.padStart;
  // @ts-expect-error: the test removes the method to stand in for Chromium 56.
  String.prototype.padStart = undefined;
  try {
    assert.equal(trackLabel(track(3, 2), true), '2-03');
  } finally {
    String.prototype.padStart = padStart;
  }
});

test('a shuffled album keeps each track its own number', () => {
  assert.deepEqual(
    [track(3), track(1), track(2)].map(t => trackLabel(t, false)),
    ['3', '1', '2'],
  );
});

test('an item without index has an empty label', () => {
  assert.equal(trackLabel({}, false), '');
  assert.equal(trackLabel({}, true), '');
});

test('an album is multi-disc when any track is on a disc other than 1', () => {
  assert.equal(isMultiDisc([track(1, 1), track(2, 1)]), false);
  assert.equal(isMultiDisc([track(1, 1), track(1, 2)]), true);
  assert.equal(isMultiDisc([{ index: 1 }, { index: 2 }]), false, 'tracks with no disc number are on one disc');
});
