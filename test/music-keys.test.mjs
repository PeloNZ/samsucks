import assert from 'node:assert/strict';
import { test } from 'node:test';

const { createMusicKeys } = await import('../app/js/music/keys.js');

// A fake music session that records the calls the key handler makes.
function fakeSession({ state = 'playing', time = 0, duration = 200000 } = {}) {
  const calls = [];
  return {
    calls,
    state: () => state,
    time: () => time,
    duration: () => duration,
    pause: () => calls.push('pause'),
    resume: () => calls.push('resume'),
    seek: ms => calls.push('seek ' + ms),
    next: () => calls.push('next'),
    previous: () => calls.push('previous'),
  };
}

test('playpause pauses a playing track and takes the key', () => {
  const s = fakeSession({ state: 'playing' });
  assert.equal(createMusicKeys(s).onKey('playpause'), true);
  assert.deepEqual(s.calls, ['pause']);
});

test('playpause resumes a paused track and takes the key', () => {
  const s = fakeSession({ state: 'paused' });
  assert.equal(createMusicKeys(s).onKey('playpause'), true);
  assert.deepEqual(s.calls, ['resume']);
});

test('no music key is taken while nothing plays', () => {
  for (const action of ['playpause', 'ff', 'rw', 'nexttrack', 'prevtrack']) {
    const s = fakeSession({ state: 'stopped' });
    assert.equal(createMusicKeys(s).onKey(action), false, action);
    assert.deepEqual(s.calls, [], action);
  }
});

test('other actions are not taken while music plays', () => {
  for (const action of ['enter', 'left', 'play', 'stop', 'back']) {
    const s = fakeSession();
    assert.equal(createMusicKeys(s).onKey(action), false, action);
    assert.deepEqual(s.calls, [], action);
  }
});

test('ff seeks 10 s ahead and rw 10 s back', () => {
  const ff = fakeSession({ time: 60000 });
  assert.equal(createMusicKeys(ff).onKey('ff'), true);
  assert.deepEqual(ff.calls, ['seek 70000']);
  const rw = fakeSession({ time: 60000 });
  assert.equal(createMusicKeys(rw).onKey('rw'), true);
  assert.deepEqual(rw.calls, ['seek 50000']);
});

test('rw within 10 s of the start seeks to the start', () => {
  const s = fakeSession({ time: 4000 });
  createMusicKeys(s).onKey('rw');
  assert.deepEqual(s.calls, ['seek 0']);
});

test('ff within 10 s of the end seeks to the end of the track at most', () => {
  const s = fakeSession({ time: 195000, duration: 200000 });
  createMusicKeys(s).onKey('ff');
  assert.deepEqual(s.calls, ['seek 200000']);
});

test('ff seeks 10 s ahead when the track length is unknown', () => {
  const s = fakeSession({ time: 5000, duration: 0 });
  createMusicKeys(s).onKey('ff');
  assert.deepEqual(s.calls, ['seek 15000']);
});

test('nexttrack skips to the next track and prevtrack to the previous', () => {
  const n = fakeSession();
  assert.equal(createMusicKeys(n).onKey('nexttrack'), true);
  assert.deepEqual(n.calls, ['next']);
  const p = fakeSession();
  assert.equal(createMusicKeys(p).onKey('prevtrack'), true);
  assert.deepEqual(p.calls, ['previous']);
});
