import assert from 'node:assert/strict';
import { test } from 'node:test';
import { installFakeDom } from './fake-dom.mjs';

installFakeDom();

const { createMusicKeys } = await import('../app/js/music/keys.js');
const { createMusicSession } = await import('../app/js/music/session.js');
const router = await import('../app/js/router.js');
const { initInput, inject } = await import('../app/js/input.js');

const queueItem = n => ({
  playQueueItemID: 100 + n,
  ratingKey: String(500 + n),
  title: 'Track ' + n,
  duration: 200000,
  Media: [{ Part: [{ key: '/library/parts/' + n + '/file.mp3' }] }],
});

// The real music session and key handler behind router.init, with a fake server, store and audio player at the boundary.
function setup() {
  const audio = { calls: [], now: 60000 };
  const stored = new Map();
  const items = [queueItem(1), queueItem(2)];
  const server = {
    id: 'm1',
    url: path => 'http://pms' + path,
    createPlayQueue: async () => ({ playQueueID: 7, playQueueSelectedItemID: items[0].playQueueItemID, Metadata: items }),
    playQueue: async () => ({ playQueueID: 7, playQueueSelectedItemID: items[0].playQueueItemID, Metadata: items }),
    timeline: async () => {},
    scrobble: async () => {},
  };
  const music = createMusicSession({
    getServer: () => server,
    getUserId: () => 1,
    store: { get: (key, fallback) => (stored.has(key) ? stored.get(key) : fallback), set: (key, value) => stored.set(key, value) },
    createAudio: () => ({
      open() {},
      stop: () => audio.calls.push('stop'),
      pause: () => audio.calls.push('pause'),
      resume: () => audio.calls.push('resume'),
      restart: () => audio.calls.push('restart'),
      seek: ms => audio.calls.push('seek ' + ms),
      time: () => audio.now,
    }),
    doc: { hidden: false, addEventListener() {} },
  });
  const keys = createMusicKeys(music, router.top);
  const root = { appendChild() {}, removeChild() {} };
  router.init(root, keys.onUnhandled, keys.onKey);
  initInput({ document: globalThis.document, raf: cb => cb() });
  return { audio, music, root };
}

const screen = (extra = {}) => ({
  el: { classList: { add() {}, remove() {}, contains: () => false }, parentNode: null },
  ...extra,
});

async function playing() {
  const rig = setup();
  await rig.music.play({ kind: 'album', item: { ratingKey: '1' } });
  rig.audio.calls.length = 0;
  router.reset(screen());
  return rig;
}

test('with music playing, every media key acts on music from any screen', async () => {
  const cases = [
    ['pause', ['pause'], 'paused'],
    ['playpause', ['pause'], 'paused'],
    ['stop', ['stop'], 'stopped'],
    ['ff', ['seek 70000'], 'playing'],
    ['rw', ['seek 50000'], 'playing'],
    ['play', [], 'playing'],
  ];
  for (const [action, calls, state] of cases) {
    const { audio, music } = await playing();
    assert.equal(inject(action), true, action);
    assert.deepEqual(audio.calls, calls, action);
    assert.equal(music.state(), state, action);
  }
});

test('a screen that takes media keys for itself does not block them while music plays or is paused', async () => {
  for (const action of ['playpause', 'play', 'pause', 'stop', 'ff', 'rw', 'nexttrack', 'prevtrack']) {
    const { audio } = await playing();
    const seen = [];
    router.reset(screen({ onKey: a => seen.push(a) > 0 }));
    assert.equal(inject(action), true, action);
    assert.deepEqual(seen, [], action);
    assert.ok(audio.calls.length > 0 || action === 'play' || action === 'nexttrack' || action === 'prevtrack', action);
  }
});

test('the video player keeps every media key while music plays', async () => {
  for (const action of ['playpause', 'play', 'pause', 'stop', 'ff', 'rw', 'nexttrack', 'prevtrack']) {
    const { audio } = await playing();
    const seen = [];
    router.reset(screen({ ownsMediaKeys: true, onKey: a => seen.push(a) > 0 }));
    assert.equal(inject(action), true, action);
    assert.deepEqual(seen, [action]);
    assert.deepEqual(audio.calls, [], action);
  }
});

// Music that played and then stopped: the queue stays stored.
async function stopped() {
  const rig = await playing();
  rig.music.stop();
  rig.audio.calls.length = 0;
  return rig;
}

test('with music stopped the hook takes no key and the top screen gets Play first', async () => {
  for (const action of ['play', 'playpause']) {
    const { audio, music } = await stopped();
    const seen = [];
    router.reset(screen({ onKey: a => seen.push(a) > 0 }));
    assert.equal(inject(action), true, action);
    assert.deepEqual(seen, [action]);
    assert.equal(music.state(), 'stopped', action);
    assert.deepEqual(audio.calls, [], action);
  }
});

test('with music stopped and no screen taking it, Play or Play/Pause resumes the stored queue in place', async () => {
  for (const action of ['play', 'playpause']) {
    const { music } = await stopped();
    const shown = screen();
    router.reset(shown);
    assert.equal(inject(action), true, action);
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(music.state(), 'playing', action);
    assert.equal(music.current().title, 'Track 1');
    assert.equal(router.top(), shown, 'the screen stays the same');
  }
});

test('with music stopped, the other media keys are not taken', async () => {
  for (const action of ['pause', 'stop', 'ff', 'rw', 'nexttrack', 'prevtrack']) {
    const { audio } = await stopped();
    router.reset(screen());
    assert.equal(inject(action), false, action);
    assert.deepEqual(audio.calls, [], action);
  }
});

test('with nothing stored, Play is not taken', async () => {
  const { music } = setup();
  router.reset(screen());
  assert.equal(inject('play'), false);
  assert.equal(music.state(), 'stopped');
});
