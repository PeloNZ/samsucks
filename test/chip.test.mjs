import assert from 'node:assert/strict';
import { test } from 'node:test';

const { chipText } = await import('../app/js/ui/chip.js');

const TRACK = { title: 'Gotta Get Away', grandparentTitle: 'The Offspring' };

test('the chip reads "♪ title · artist" while a track plays', () => {
  assert.equal(chipText(TRACK, 'playing'), '♪ Gotta Get Away · The Offspring');
});

test('the chip reads "❚❚ title · artist" while the track is paused', () => {
  assert.equal(chipText(TRACK, 'paused'), '❚❚ Gotta Get Away · The Offspring');
});

test('the chip is empty, so hidden, when nothing plays', () => {
  assert.equal(chipText(null, 'stopped'), '');
});

test('a track with no artist shows the title alone', () => {
  assert.equal(chipText({ title: 'Untitled' }, 'playing'), '♪ Untitled');
});
