import assert from 'node:assert/strict';
import { test } from 'node:test';
import { installFakeDom } from './fake-dom.mjs';

installFakeDom();
const { chipText, createChip } = await import('../app/js/ui/chip.js');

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

// A music session that plays `track` in `state`; `set` changes both and tells listeners.
// `stored` is the track of a queue stored by an earlier app run, which `resumable` names while nothing plays.
// `notice` is the message after playback errors.
function fakeMusic(track = null, state = 'stopped', stored = null, notice = '') {
  const listeners = new Set();
  return {
    current: () => track,
    state: () => state,
    resumable: () => (track ? null : stored),
    notice: () => notice,
    onChange(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    set(t, s) {
      track = t;
      state = s;
      listeners.forEach(fn => fn());
    },
  };
}

function setup({ track = TRACK, state = 'playing', screen = 'home', stored = null, notice = '' } = {}) {
  const music = fakeMusic(track, state, stored, notice);
  const opened = [];
  let top = screen;
  const blurred = [];
  document.activeElement = { blur: () => blurred.push('blur') };
  const chip = createChip({ music, topName: () => top, open: () => opened.push('now-playing'), doc: document });
  const go = name => {
    top = name;
    chip.refresh();
  };
  return { chip, music, opened, go, blurred, el: chip.el, html: document.documentElement };
}

test('the chip shows on the music pages while a track plays, as one element in the page', () => {
  const { el } = setup();
  assert.ok(document.body.children.includes(el));
  assert.equal(el.textContent, '♪ Gotta Get Away · The Offspring');
  assert.ok(!el.classList.contains('hidden'));
});

test('the chip hides when nothing plays and on screens that are not music pages', () => {
  const { el, music, go } = setup();
  music.set(null, 'stopped');
  assert.ok(el.classList.contains('hidden'));
  music.set(TRACK, 'paused');
  assert.equal(el.textContent, '❚❚ Gotta Get Away · The Offspring');
  assert.ok(!el.classList.contains('hidden'));
  for (const name of ['nowplaying', 'player', 'library', 'detail', 'settings', 'search']) {
    go(name);
    assert.ok(el.classList.contains('hidden'), name);
  }
  for (const name of ['home', 'music', 'album', 'artist', 'playlist']) {
    go(name);
    assert.ok(!el.classList.contains('hidden'), name);
  }
});

test('Up that the page does not take moves focus to the chip; Enter opens now-playing and the chip lets focus go', () => {
  const { chip, el, html, opened, blurred } = setup();
  assert.equal(chip.takeUp('up'), true);
  assert.ok(el.classList.contains('focus'));
  assert.ok(html.classList.contains('chip-focus'));
  assert.deepEqual(blurred, ['blur']); // a focused text input lets go too
  assert.equal(chip.onKey('enter'), true);
  assert.deepEqual(opened, ['now-playing']);
  assert.ok(!el.classList.contains('focus'));
  assert.ok(!html.classList.contains('chip-focus'));
});

test('on the chip, Down or Back give focus back to the page; Left, Right and Up stay; other keys pass on', () => {
  const { chip, el } = setup();
  for (const leave of ['down', 'back']) {
    chip.takeUp('up');
    for (const stay of ['left', 'right', 'up']) assert.equal(chip.onKey(stay), true, stay);
    assert.ok(el.classList.contains('focus'));
    assert.equal(chip.onKey('playpause'), false);
    assert.equal(chip.onKey(leave), true);
    assert.ok(!el.classList.contains('focus'), leave);
  }
  assert.equal(chip.onKey('down'), false); // without focus the chip takes no key
});

test('Up does not reach a hidden chip, and only Up moves focus to it', () => {
  const { chip, music } = setup();
  assert.equal(chip.takeUp('left'), false);
  music.set(null, 'stopped');
  assert.equal(chip.takeUp('up'), false);
});

test('a screen change or a stop takes focus off the chip', () => {
  const { chip, el, go, music, html } = setup();
  chip.takeUp('up');
  go('album');
  assert.ok(!el.classList.contains('focus'));
  chip.takeUp('up');
  music.set(null, 'stopped');
  assert.ok(!el.classList.contains('focus'));
  assert.ok(!html.classList.contains('chip-focus'));
});

test('while the chip shows, <html> carries chip-shown, so a top bar can make room for it', () => {
  const { music, html, go } = setup();
  assert.ok(html.classList.contains('chip-shown'));
  go('nowplaying');
  assert.ok(!html.classList.contains('chip-shown'));
  go('home');
  music.set(null, 'stopped');
  assert.ok(!html.classList.contains('chip-shown'));
});

test('after a relaunch with a stored queue, the chip shows its track, paused, and Enter asks to open it', () => {
  const { chip, el, opened } = setup({ track: null, state: 'stopped', stored: TRACK });
  assert.equal(el.textContent, '❚❚ Gotta Get Away · The Offspring');
  assert.ok(!el.classList.contains('hidden'));
  chip.takeUp('up');
  chip.onKey('enter');
  assert.deepEqual(opened, ['now-playing']);
});

test('when errors stopped playback, the chip shows the message', () => {
  const { el } = setup({ track: null, state: 'stopped', stored: TRACK, notice: "Can't play on this device" });
  assert.equal(el.textContent, "Can't play on this device");
  assert.ok(!el.classList.contains('hidden'));
});
