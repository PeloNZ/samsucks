import assert from 'node:assert/strict';
import { test } from 'node:test';

const { createMusicKeys } = await import('../app/js/music/keys.js');
const { createMusicSession } = await import('../app/js/music/session.js');

const queueItem = (n, duration) => ({
  playQueueItemID: 100 + n,
  ratingKey: String(500 + n),
  key: '/library/metadata/' + (500 + n),
  title: 'Track ' + n,
  duration,
  Media: [{ Part: [{ key: '/library/parts/' + n + '/file.mp3' }] }],
});

// The real music session and key handler, with a fake server and a fake audio player at the boundary.
// The play queue holds two tracks of `duration` ms; `audio.now` is the position the player reports.
function setup({ duration = 200000 } = {}) {
  const audio = { calls: [], now: 0 };
  const items = [queueItem(1, duration), queueItem(2, duration)];
  const server = {
    id: 'm1',
    url: path => 'http://pms' + path,
    createPlayQueue: async () => ({ playQueueID: 7, playQueueSelectedItemID: items[0].playQueueItemID, Metadata: items }),
    playQueue: async () => ({ Metadata: items }),
    timeline: async () => {},
    scrobble: async () => {},
  };
  const music = createMusicSession({
    getServer: () => server,
    getUserId: () => 1,
    store: { get: (_key, fallback) => fallback, set() {} },
    createAudio: () => ({
      open() {},
      stop() {},
      pause: () => audio.calls.push('pause'),
      resume: () => audio.calls.push('resume'),
      restart: () => audio.calls.push('restart'),
      seek: ms => audio.calls.push('seek ' + ms),
      time: () => audio.now,
    }),
    doc: { hidden: false, addEventListener() {} },
  });
  return { audio, music, keys: createMusicKeys(music, () => undefined) };
}

async function playing(options) {
  const rig = setup(options);
  await rig.music.play({ kind: 'album', item: { ratingKey: '1' } });
  return rig;
}

test('playpause pauses a playing track and takes the key', async () => {
  const { audio, music, keys } = await playing();
  assert.equal(keys.onKey('playpause'), true);
  assert.deepEqual(audio.calls, ['pause']);
  assert.equal(music.state(), 'paused');
});

test('playpause resumes a paused track and takes the key', async () => {
  const { audio, music, keys } = await playing();
  music.pause();
  audio.calls.length = 0;
  assert.equal(keys.onKey('playpause'), true);
  assert.deepEqual(audio.calls, ['resume']);
  assert.equal(music.state(), 'playing');
});

test('no music key is taken while nothing plays', () => {
  for (const action of ['playpause', 'ff', 'rw', 'nexttrack', 'prevtrack']) {
    const { audio, keys } = setup();
    assert.equal(keys.onKey(action), false, action);
    assert.deepEqual(audio.calls, [], action);
  }
});

test('no music key is taken after playback stops', async () => {
  const { audio, music, keys } = await playing();
  music.stop();
  for (const action of ['playpause', 'ff', 'rw', 'nexttrack', 'prevtrack']) assert.equal(keys.onKey(action), false, action);
  assert.deepEqual(audio.calls, []);
});

test('other actions are not taken while music plays', async () => {
  for (const action of ['enter', 'left', 'back', 'red']) {
    const { audio, keys } = await playing();
    assert.equal(keys.onKey(action), false, action);
    assert.deepEqual(audio.calls, [], action);
  }
});

test('ff seeks 10 s ahead and rw 10 s back', async () => {
  const ff = await playing();
  ff.audio.now = 60000;
  assert.equal(ff.keys.onKey('ff'), true);
  assert.deepEqual(ff.audio.calls, ['seek 70000']);
  const rw = await playing();
  rw.audio.now = 60000;
  assert.equal(rw.keys.onKey('rw'), true);
  assert.deepEqual(rw.audio.calls, ['seek 50000']);
});

test('rw within 10 s of the start seeks to the start', async () => {
  const { audio, keys } = await playing();
  audio.now = 4000;
  keys.onKey('rw');
  assert.deepEqual(audio.calls, ['seek 0']);
});

test('ff within 10 s of the end seeks to the end of the track at most', async () => {
  const { audio, keys } = await playing({ duration: 200000 });
  audio.now = 195000;
  keys.onKey('ff');
  assert.deepEqual(audio.calls, ['seek 200000']);
});

test('ff seeks 10 s ahead when the track length is unknown', async () => {
  const { audio, keys } = await playing({ duration: 0 });
  audio.now = 5000;
  keys.onKey('ff');
  assert.deepEqual(audio.calls, ['seek 15000']);
});

test('nexttrack skips to the next track and prevtrack to the previous', async () => {
  const { music, keys } = await playing();
  assert.equal(keys.onKey('nexttrack'), true);
  assert.equal(music.current().title, 'Track 2');
  assert.equal(keys.onKey('prevtrack'), true);
  assert.equal(music.current().title, 'Track 1');
});

test('stop, pause and playpause cancel a play that waits for its queue, and take the key', async () => {
  for (const action of ['stop', 'pause', 'playpause']) {
    const { audio, music, keys } = setup();
    const playing = music.play({ kind: 'album', item: { ratingKey: '1' } });
    assert.equal(music.state(), 'loading', action);
    assert.equal(keys.onKey(action), true, action);
    assert.equal(music.state(), 'stopped', action);
    await playing;
    assert.equal(music.state(), 'stopped', action);
    assert.deepEqual(audio.calls, [], action);
  }
});

test('play does not cancel a play that waits for its queue', async () => {
  const { music, keys } = setup();
  const playing = music.play({ kind: 'album', item: { ratingKey: '1' } });
  keys.onKey('play');
  await playing;
  assert.equal(music.state(), 'playing');
});
