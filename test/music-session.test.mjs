import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const { Server } = await import('../app/js/plex/server.js');
const { initClient } = await import('../app/js/plex/client.js');
const { createMusicSession } = await import('../app/js/music/session.js');

initClient({ store: { get: (_key, fallback) => fallback, set() {} }, device: { platform: 'Web', model: 'Browser', name: 'SamSUCKS' } });

const fixture = name => JSON.parse(readFileSync(new URL('./fixtures/music/' + name, import.meta.url), 'utf8'));
// One real queue item (ticket 01 probe); the fake queue copies it with new ids.
const ITEM = fixture('play-queue-album.json').MediaContainer.Metadata[0];

function track(n) {
  return {
    ...ITEM,
    playQueueItemID: 1000 + n,
    ratingKey: String(500 + n),
    key: '/library/metadata/' + (500 + n),
    title: 'Track ' + n,
    parentRatingKey: n > 3 ? 'album-two' : ITEM.parentRatingKey, // tracks 4 and up come from a second album
    Media: [{ ...ITEM.Media[0], Part: [{ ...ITEM.Media[0].Part[0], key: '/library/parts/' + n + '/file.mp3' }] }],
  };
}

// A fake Plex play queue behind fetch, with the window rules from the probe (probe.md rows 1, 3, 6, 7):
// POST answers 10 items each side of the selected item; GET answers `window` items each side of `center`.
// With `holdReads`, each window read waits until the test calls `release()`.
// `timelineAnswer` is the playbackState the fake server answers to a timeline, or a function from a report's parameters to it; `failReports` makes timeline and scrobble calls fail.
// `failRate` makes `/:/rate` answer HTTP 500.
// `refuseTranscode` makes the transcode decision answer 2000 (probe.md row 24). `refuseShuffle` makes shuffle and
// unshuffle answer 404, as the user's server does for an album queue (2026-11-29).
// `stored` makes queue 77 exist before any POST, with item 3 selected, as a queue from an earlier app run.
// `failReads` makes every window read (`GET /playQueues/77`) fail. With `holdShuffle`, a shuffle or unshuffle waits
// until the test calls `release()`.
function fakePlex({
  tracks = 7,
  holdReads = false,
  timelineAnswer,
  failReports = false,
  failRate = false,
  failReads = false,
  holdShuffle = false,
  stored = false,
  refuseTranscode = false,
  refuseShuffle = false,
} = {}) {
  const calls = [];
  const held = [];
  let queue = null;
  if (stored) queue = { id: 77, items: Array.from({ length: tracks }, (_, i) => track(i + 1)), selected: 1003, shuffled: false };
  const reply = mc => ({ ok: true, text: async () => JSON.stringify({ MediaContainer: mc }) });
  const windowAt = (center, size) => {
    const at = queue.items.findIndex(t => t.playQueueItemID === center);
    return queue.items.slice(Math.max(0, at - size), at + size + 1);
  };
  globalThis.fetch = async (url, init = {}) => {
    const u = new URL(String(url));
    calls.push({ method: init.method || 'GET', path: u.pathname, params: Object.fromEntries(u.searchParams) });
    if (init.method === 'POST' && u.pathname === '/playQueues') {
      const items = Array.from({ length: tracks }, (_, i) => track(i + 1));
      const key = u.searchParams.get('key');
      const selected = (key && items.find(t => t.key === key)) || items[0];
      queue = { id: 77, items, selected: selected.playQueueItemID, shuffled: u.searchParams.get('shuffle') === '1' };
      return reply({
        playQueueID: 77,
        playQueueSelectedItemID: queue.selected,
        playQueueShuffled: queue.shuffled,
        playQueueTotalCount: tracks,
        Metadata: windowAt(queue.selected, 10),
      });
    }
    if (u.pathname === '/playQueues/77' && !queue) return { ok: false, status: 404, text: async () => '<html>404 Not Found</html>' };
    if (u.pathname === '/playQueues/77') {
      // The answer is the queue as it was when the request arrived, even when it lands later.
      const center = Number(u.searchParams.get('center')) || queue.selected;
      const size = Number(u.searchParams.get('window')) || 10;
      const mc = {
        playQueueID: 77,
        playQueueSelectedItemID: queue.selected,
        playQueueTotalCount: tracks,
        Metadata: windowAt(center, size),
      };
      if (holdReads) await new Promise(resolve => held.push(resolve));
      if (failReads) return { ok: false, status: 500, text: async () => '' };
      return reply(mc);
    }
    // Shuffle puts the selected item first and the rest in a new order (here: reversed); unshuffle restores the
    // natural order. Each answers a window around the selected item. Reset selects the first item and answers
    // an empty container (probe.md rows 8 and 9).
    if (init.method === 'PUT' && /^\/playQueues\/77\/(shuffle|unshuffle)$/.test(u.pathname)) {
      if (refuseShuffle) return { ok: false, status: 404, text: async () => '<html>404 Not Found</html>' };
      if (holdShuffle) await new Promise(resolve => held.push(resolve));
      const natural = queue.items.slice().sort((a, b) => a.playQueueItemID - b.playQueueItemID);
      if (u.pathname.endsWith('/unshuffle')) queue.items = natural;
      else {
        const rest = natural.filter(t => t.playQueueItemID !== queue.selected).reverse();
        queue.items = [natural.find(t => t.playQueueItemID === queue.selected), ...rest];
      }
      queue.shuffled = !u.pathname.endsWith('/unshuffle');
      return reply({
        playQueueID: 77,
        playQueueSelectedItemID: queue.selected,
        playQueueShuffled: queue.shuffled,
        playQueueTotalCount: tracks,
        Metadata: windowAt(queue.selected, 10),
      });
    }
    if (init.method === 'PUT' && u.pathname === '/playQueues/77/reset') {
      queue.selected = queue.items[0].playQueueItemID;
      return reply({ playQueueID: 77, size: 0, playQueueTotalCount: tracks });
    }
    if (u.pathname === '/audio/:/transcode/universal/decision') {
      const name = refuseTranscode ? 'transcode-decision-no-profile.json' : 'transcode-decision-ok.json';
      return { ok: true, text: async () => readFileSync(new URL('./fixtures/music/' + name, import.meta.url), 'utf8') };
    }
    if (u.pathname === '/audio/:/transcode/universal/stop') return { ok: true, text: async () => '' };
    // `/:/rate` answers 200 with an empty text/html body (probe.md row 22).
    if (init.method === 'PUT' && u.pathname === '/:/rate') {
      return failRate ? { ok: false, status: 500, text: async () => '' } : { ok: true, text: async () => '' };
    }
    if (u.pathname === '/:/timeline' || u.pathname === '/:/scrobble') {
      // The server's selection follows the item a timeline names (probe.md row 20).
      if (failReports) throw new Error('network down');
      const named = queue && Number(u.searchParams.get('playQueueItemID'));
      if (named && queue.items.some(t => t.playQueueItemID === named)) queue.selected = named;
      const answer = typeof timelineAnswer === 'function' ? timelineAnswer(Object.fromEntries(u.searchParams)) : timelineAnswer;
      const body = u.pathname === '/:/timeline' && answer ? { playbackState: answer } : null;
      return { ok: true, text: async () => (body ? JSON.stringify({ MediaContainer: body }) : '') };
    }
    return { ok: false, status: 404, text: async () => '' };
  };
  const release = async () => {
    for (const resolve of held.splice(0)) resolve();
    await new Promise(resolve => setImmediate(resolve));
  };
  return { calls, release };
}

function fakeAudio() {
  // `order` lists opens and pauses in the order they came: a real player's open plays, whatever came before it.
  const audio = { opened: [], stops: 0, listener: null, calls: [], now: 0, order: [] };
  audio.create = listener => {
    audio.listener = listener;
    return {
      open(url) {
        audio.opened.push(url);
        audio.order.push('open');
      },
      pause: () => {
        audio.calls.push('pause');
        audio.order.push('pause');
      },
      resume: () => audio.calls.push('resume'),
      restart: () => audio.calls.push('restart'),
      seek: ms => audio.calls.push('seek ' + ms),
      time: () => audio.now,
      stop() {
        audio.stops++;
      },
    };
  };
  return audio;
}

function memoryStore() {
  const data = new Map();
  return {
    data,
    get: (key, fallback) => (data.has(key) ? data.get(key) : fallback),
    set(key, value) {
      if (value === undefined) data.delete(key);
      else data.set(key, value);
    },
  };
}

function fakeDoc() {
  const listeners = {};
  return {
    hidden: false,
    addEventListener(type, fn) {
      if (!listeners[type]) listeners[type] = [];
      listeners[type].push(fn);
    },
    fire(type) {
      for (const fn of listeners[type] || []) fn();
    },
  };
}

const ALBUM = { ratingKey: '32270', type: 'album', title: '1' };

// A clock that moves only when the test ticks it. `tick(ms)` runs the intervals that fall due.
function fakeTimers() {
  const timers = { intervals: new Map(), next: 1 };
  timers.setInterval = (fn, ms) => {
    timers.intervals.set(timers.next, { fn, ms });
    return timers.next++;
  };
  timers.clearInterval = id => timers.intervals.delete(id);
  timers.tick = () => {
    for (const { fn } of [...timers.intervals.values()]) fn();
  };
  return timers;
}

// `entry` is a stored queue entry from an earlier app run.
function setup(opts = {}) {
  const plex = fakePlex(opts);
  const timers = fakeTimers();
  const audio = fakeAudio();
  const store = memoryStore();
  if (opts.entry) store.set('musicQueue', opts.entry);
  const doc = fakeDoc();
  const server = new Server({ uri: 'http://pms:32400', token: 'tok', name: 'pms', id: 'm1' });
  const music = createMusicSession({
    getServer: () => server,
    getUserId: () => 9,
    store,
    createAudio: audio.create,
    doc,
    timers,
    canPlay: opts.canPlay,
  });
  // The timeline reports sent so far, as their query parameters.
  const reports = () => plex.calls.filter(c => c.path === '/:/timeline').map(c => c.params);
  return { music, plex, audio, store, doc, timers, reports };
}

test('playing an album creates an audio play queue for it and opens its first track', async () => {
  const { music, plex, audio } = setup();
  await music.play({ kind: 'album', item: ALBUM });
  const post = plex.calls.find(c => c.method === 'POST');
  assert.equal(post.path, '/playQueues');
  assert.equal(post.params.type, 'audio');
  assert.equal(post.params.uri, 'server://m1/com.plexapp.plugins.library/library/metadata/32270');
  assert.deepEqual(audio.opened, ['http://pms:32400/library/parts/1/file.mp3?X-Plex-Token=tok']);
  assert.equal(music.current().title, 'Track 1');
});

test('playing a playlist creates the queue with its playlistID and no uri', async () => {
  const { music, plex, audio } = setup();
  await music.play({ kind: 'playlist', item: { ratingKey: '83597' }, track: { key: '/library/metadata/503' }, shuffle: true });
  const post = plex.calls.find(c => c.method === 'POST');
  assert.equal(post.params.playlistID, '83597');
  assert.equal(post.params.uri, undefined);
  assert.equal(post.params.key, '/library/metadata/503');
  assert.equal(post.params.shuffle, '1');
  assert.deepEqual(audio.opened, ['http://pms:32400/library/parts/3/file.mp3?X-Plex-Token=tok']);
});

test('playing from a track sends its key and opens that track', async () => {
  const { music, plex, audio } = setup();
  await music.play({ kind: 'album', item: ALBUM, track: { key: '/library/metadata/504' } });
  assert.equal(plex.calls.find(c => c.method === 'POST').params.key, '/library/metadata/504');
  assert.deepEqual(audio.opened, ['http://pms:32400/library/parts/4/file.mp3?X-Plex-Token=tok']);
  assert.equal(music.current().title, 'Track 4');
});

test('playing an artist creates an audio play queue for the artist and opens its first track', async () => {
  const { music, plex, audio } = setup();
  await music.play({ kind: 'artist', item: { ratingKey: '32223' } });
  const post = plex.calls.find(c => c.method === 'POST');
  assert.equal(post.params.type, 'audio');
  assert.equal(post.params.uri, 'server://m1/com.plexapp.plugins.library/library/metadata/32223');
  assert.equal(post.params.key, undefined);
  assert.equal(audio.opened.length, 1);
  assert.equal(music.current().title, 'Track 1');
});

test('shuffle creates the queue with shuffle=1', async () => {
  const { music, plex } = setup();
  await music.play({ kind: 'album', item: ALBUM, shuffle: true });
  assert.equal(plex.calls.find(c => c.method === 'POST').params.shuffle, '1');
});

test('when a track ends the next one opens', async () => {
  const { music, audio } = setup();
  await music.play({ kind: 'album', item: ALBUM });
  await audio.listener.onEnd();
  assert.equal(audio.opened[1], 'http://pms:32400/library/parts/2/file.mp3?X-Plex-Token=tok');
  assert.equal(music.current().title, 'Track 2');
});

test('the queue, the current item, the user and the server are stored, and the item follows the track', async () => {
  const { music, audio, store } = setup();
  await music.play({ kind: 'album', item: ALBUM });
  assert.deepEqual(store.get('musicQueue'), {
    queueId: 77,
    itemId: 1001,
    userId: 9,
    serverId: 'm1',
    title: 'Track 1',
    artist: ITEM.grandparentTitle,
    kind: 'album',
    from: '1',
    key: ALBUM.ratingKey,
  });
  await audio.listener.onEnd();
  assert.equal(store.get('musicQueue').itemId, 1002);
});

test('near the end of the window the session reads 50 items each side of the current item', async () => {
  // 120 tracks. The POST answer holds tracks 1-11, so track 1 is within 10 of its end: read centred on item 1001.
  // That read holds tracks 1-51; track 41 is the first within 10 of its end: read centred on item 1041.
  const { music, plex, audio } = setup({ tracks: 120 });
  await music.play({ kind: 'album', item: ALBUM });
  for (let n = 1; n < 42; n++) await audio.listener.onEnd();
  const reads = plex.calls.filter(c => c.path === '/playQueues/77').map(c => c.params);
  assert.deepEqual(reads, [
    { window: '50', center: '1001' },
    { window: '50', center: '1041' },
  ]);
  assert.equal(music.current().title, 'Track 42');
  assert.equal(audio.opened[11], 'http://pms:32400/library/parts/12/file.mp3?X-Plex-Token=tok');
});

test('a queue the first answer holds whole makes no window read', async () => {
  const { music, plex, audio } = setup({ tracks: 7 });
  await music.play({ kind: 'album', item: ALBUM });
  for (let n = 1; n < 7; n++) await audio.listener.onEnd();
  assert.equal(plex.calls.filter(c => c.path === '/playQueues/77').length, 0);
  assert.equal(music.current().title, 'Track 7');
});

test('after the last track playback stops, nothing is current, and the stored queue stays', async () => {
  const { music, audio, store } = setup({ tracks: 2 });
  await music.play({ kind: 'album', item: ALBUM });
  await audio.listener.onEnd();
  await audio.listener.onEnd();
  assert.equal(music.current(), null);
  assert.equal(audio.stops, 1);
  assert.equal(store.get('musicQueue').itemId, 1002);
});

test('a failed last track stops playback and opens nothing more', async () => {
  const { music, audio } = setup({ tracks: 1 });
  await music.play({ kind: 'album', item: ALBUM });
  audio.listener.onError('MEDIA_ERR_SRC_NOT_SUPPORTED');
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(music.current(), null);
  assert.equal(audio.stops, 1);
  assert.equal(audio.opened.length, 1);
});

test('hiding the page stops playback and keeps the stored queue', async () => {
  const { music, audio, doc, store } = setup();
  await music.play({ kind: 'album', item: ALBUM });
  doc.hidden = true;
  doc.fire('visibilitychange');
  assert.equal(music.current(), null);
  assert.equal(audio.stops, 1);
  assert.equal(store.get('musicQueue').queueId, 77);
});

test('clear stops playback and removes the stored queue', async () => {
  const { music, audio, store } = setup();
  await music.play({ kind: 'album', item: ALBUM });
  music.clear();
  assert.equal(music.current(), null);
  assert.equal(audio.stops, 1);
  assert.equal(store.get('musicQueue'), undefined);
});

test('a stop before the queue answer arrives opens nothing', async () => {
  const { music, audio } = setup();
  const playing = music.play({ kind: 'album', item: ALBUM });
  music.stop();
  await playing;
  assert.deepEqual(audio.opened, []);
  assert.equal(music.current(), null);
});

test('listeners hear each change of the current item until they unsubscribe', async () => {
  const { music, audio } = setup({ tracks: 2 });
  const heard = [];
  const off = music.onChange(() => heard.push(music.current() && music.current().title));
  await music.play({ kind: 'album', item: ALBUM });
  await audio.listener.onEnd();
  off();
  await audio.listener.onEnd();
  assert.deepEqual(heard, [null, 'Track 1', 'Track 2']); // the press, then each track
});

test('a stop while the session waits for a window read at the end of its window plays nothing after the stop', async () => {
  const { music, plex, audio } = setup({ tracks: 40, holdReads: true });
  await music.play({ kind: 'album', item: ALBUM });
  for (let n = 1; n < 11; n++) await audio.listener.onEnd(); // Track 11: the last item the POST answer holds
  const ended = audio.listener.onEnd(); // waits for the held window read
  music.stop();
  await plex.release();
  await ended;
  assert.equal(music.current(), null);
  assert.equal(audio.opened.length, 11);
});

test('a new play while a window read is pending reads the window of the new queue', async () => {
  const { music, plex } = setup({ tracks: 40, holdReads: true });
  await music.play({ kind: 'album', item: ALBUM }); // its window read stays pending
  await music.play({ kind: 'album', item: ALBUM, track: { key: '/library/metadata/520' } });
  const reads = plex.calls.filter(c => c.path === '/playQueues/77');
  assert.equal(reads.length, 2);
  assert.equal(reads[1].params.center, '1020');
});

test('a jump to another track while a queue plays makes a new queue from that track and plays on from it', async () => {
  const { music, plex, audio, store } = setup();
  await music.play({ kind: 'album', item: ALBUM });
  await audio.listener.onEnd(); // Track 2 plays
  await music.play({ kind: 'album', item: ALBUM, track: { key: '/library/metadata/505' } });
  assert.equal(plex.calls.filter(c => c.method === 'POST' && c.path === '/playQueues').length, 2);
  assert.equal(audio.opened.at(-1), 'http://pms:32400/library/parts/5/file.mp3?X-Plex-Token=tok');
  assert.equal(music.current().title, 'Track 5');
  assert.equal(store.get('musicQueue').itemId, 1005);
  await audio.listener.onEnd();
  assert.equal(music.current().title, 'Track 6');
});

test('a queue answer without its selected item plays nothing, logs it and does not throw', async t => {
  const logged = t.mock.method(console, 'error', () => {});
  const { music, audio } = setup();
  globalThis.fetch = async () => ({ ok: true, text: async () => JSON.stringify({ MediaContainer: { size: 0, playQueueID: 78 } }) });
  await music.play({ kind: 'album', item: ALBUM });
  assert.deepEqual(audio.opened, []);
  assert.equal(music.current(), null);
  assert.match(logged.mock.calls.map(c => c.arguments.join(' ')).join('\n'), /play queue has no selected item/);
});

test('pause pauses the player, state reads paused, and a resume plays it again; each change is announced', async () => {
  const { music, audio } = setup();
  await music.play({ kind: 'album', item: ALBUM });
  assert.equal(music.state(), 'playing');
  let heard = 0;
  music.onChange(() => heard++);

  music.pause();
  assert.equal(music.state(), 'paused');
  music.resume();
  assert.equal(music.state(), 'playing');
  assert.deepEqual(audio.calls, ['pause', 'resume']);
  assert.equal(heard, 2);
});

test('pause and resume with nothing playing do nothing, and state reads stopped', async () => {
  const { music, audio } = setup();
  assert.equal(music.state(), 'stopped');
  music.pause();
  music.resume();
  await music.play({ kind: 'album', item: ALBUM });
  music.stop();
  music.pause();
  music.resume();
  assert.equal(music.state(), 'stopped');
  assert.deepEqual(audio.calls, []);
});

test('a track that opens after a pause plays: state reads playing', async () => {
  const { music, audio } = setup();
  await music.play({ kind: 'album', item: ALBUM });
  music.pause();
  await audio.listener.onEnd();
  assert.equal(music.state(), 'playing');
});

test('next opens the next track, also while paused', async () => {
  const { music, audio } = setup();
  await music.play({ kind: 'album', item: ALBUM });
  music.pause();
  await music.next();
  assert.equal(music.current().title, 'Track 2');
  assert.equal(music.state(), 'playing');
  assert.equal(audio.opened.length, 2);
});

test('next on the last track stops playback', async () => {
  const { music, audio } = setup({ tracks: 2 });
  await music.play({ kind: 'album', item: ALBUM });
  await music.next();
  await music.next();
  assert.equal(music.current(), null);
  assert.equal(music.state(), 'stopped');
  assert.equal(audio.stops, 1);
});

test('next after a stop plays nothing', async () => {
  const { music, audio } = setup();
  await music.play({ kind: 'album', item: ALBUM });
  music.stop();
  await music.next();
  assert.equal(audio.opened.length, 1);
  assert.equal(music.current(), null);
});

test('previous within 3 seconds of a track opens the track before it', async () => {
  const { music, audio } = setup();
  await music.play({ kind: 'album', item: ALBUM, track: { key: '/library/metadata/503' } });
  audio.now = 2999;
  await music.previous();
  assert.equal(music.current().title, 'Track 2');
  assert.equal(audio.opened.at(-1), 'http://pms:32400/library/parts/2/file.mp3?X-Plex-Token=tok');
  assert.deepEqual(audio.calls, []);
});

test('previous after 3 seconds restarts the track', async () => {
  const { music, audio } = setup();
  await music.play({ kind: 'album', item: ALBUM, track: { key: '/library/metadata/503' } });
  audio.now = 3001;
  await music.previous();
  assert.equal(music.current().title, 'Track 3');
  assert.deepEqual(audio.calls, ['restart']);
  assert.equal(audio.opened.length, 1);
});

test('previous on the first track restarts it, and after a stop does nothing', async () => {
  const { music, audio } = setup();
  await music.play({ kind: 'album', item: ALBUM });
  await music.previous();
  assert.deepEqual(audio.calls, ['restart']);
  music.stop();
  await music.previous();
  assert.deepEqual(audio.calls, ['restart']);
});

test('previous while paused restarts the track and state reads playing', async () => {
  const { music, audio } = setup();
  await music.play({ kind: 'album', item: ALBUM });
  music.pause();
  await music.previous();
  assert.equal(music.state(), 'playing');
});

test('jump opens the queue item with that id, stores it, and the tracks after it follow', async () => {
  const { music, audio, store } = setup();
  await music.play({ kind: 'album', item: ALBUM });
  await music.jump(1005);
  assert.equal(music.current().title, 'Track 5');
  assert.equal(audio.opened.at(-1), 'http://pms:32400/library/parts/5/file.mp3?X-Plex-Token=tok');
  assert.equal(store.get('musicQueue').itemId, 1005);
  await audio.listener.onEnd();
  assert.equal(music.current().title, 'Track 6');
});

test('jump to an id the window does not hold, or after a stop, does nothing', async () => {
  const { music, audio } = setup();
  await music.play({ kind: 'album', item: ALBUM });
  await music.jump(99999);
  assert.equal(music.current().title, 'Track 1');
  music.stop();
  await music.jump(1003);
  assert.equal(audio.opened.length, 1);
});

test('a jump to an item within 10 of the window end reads the window around it', async () => {
  const { music, plex } = setup({ tracks: 120 });
  await music.play({ kind: 'album', item: ALBUM }); // POST holds tracks 1-11; the first read, centred on item 1001, holds tracks 1-51
  await new Promise(resolve => setImmediate(resolve));
  await music.jump(1045); // 6 items from the end of the held window
  const reads = plex.calls.filter(c => c.path === '/playQueues/77').map(c => c.params.center);
  assert.deepEqual(reads, ['1001', '1045']);
});

test('seek moves the player and time and duration read the position and the item length in ms', async () => {
  const { music, audio } = setup();
  await music.play({ kind: 'album', item: ALBUM });
  music.seek(42000);
  audio.now = 43000;
  assert.deepEqual(audio.calls, ['seek 42000']);
  assert.equal(music.time(), 43000);
  assert.equal(music.duration(), 153808);
});

test('time, duration and seek with nothing playing are 0 and do nothing', async () => {
  const { music, audio } = setup();
  music.seek(1000);
  await music.play({ kind: 'album', item: ALBUM });
  music.stop();
  audio.calls.length = 0;
  audio.now = 5000;
  music.seek(1000);
  assert.equal(music.time(), 0);
  assert.equal(music.duration(), 0);
  assert.deepEqual(audio.calls, []);
});

test('upNext lists the held items after the current one, and is empty after a stop', async () => {
  const { music } = setup({ tracks: 4 });
  await music.play({ kind: 'album', item: ALBUM, track: { key: '/library/metadata/502' } });
  assert.deepEqual(
    music.upNext().map(it => it.title),
    ['Track 3', 'Track 4'],
  );
  music.stop();
  assert.deepEqual(music.upNext(), []);
});

test('the source is the album the queue was made from', async () => {
  const { music } = setup();
  assert.equal(music.source(), null);
  await music.play({ kind: 'album', item: { ...ALBUM, title: 'One' } });
  assert.equal(music.source().item.title, 'One');
});

test('a window read tells listeners, so a screen can show the longer Up next', async () => {
  const { music } = setup({ tracks: 120 });
  const lengths = [];
  music.onChange(() => lengths.push(music.upNext().length));
  await music.play({ kind: 'album', item: ALBUM });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(lengths.at(-1), 50);
});

test('the source is the artist or the playlist the queue was made from', async () => {
  const { music } = setup();
  await music.play({ kind: 'artist', item: { ratingKey: '40', title: 'Artist A' } });
  assert.equal(music.source().item.title, 'Artist A');
  await music.play({ kind: 'playlist', item: { ratingKey: '9001', title: 'Mix' } });
  assert.equal(music.source().item.title, 'Mix');
});

// Timeline reports (ticket 16; probe.md rows 18-20)

const flush = () => new Promise(resolve => setImmediate(resolve));

test('playing a track reports it as playing from time 0, with its queue item id', async () => {
  const { music, reports } = setup();
  await music.play({ kind: 'album', item: ALBUM });
  await flush();
  const [first] = reports();
  assert.equal(reports().length, 1);
  assert.equal(first.state, 'playing');
  assert.equal(first.ratingKey, '501');
  assert.equal(first.playQueueItemID, '1001');
  assert.equal(first.time, '0');
  assert.equal(first.duration, String(ITEM.duration));
});

test('pausing and resuming each report the new state and the position', async () => {
  const { music, audio, reports } = setup();
  await music.play({ kind: 'album', item: ALBUM });
  audio.now = 4200;
  music.pause();
  music.resume();
  await flush();
  assert.deepEqual(
    reports()
      .slice(1)
      .map(r => [r.state, r.time, r.playQueueItemID]),
    [
      ['paused', '4200', '1001'],
      ['playing', '4200', '1001'],
    ],
  );
});

test('Previous on a paused track restarts it and reports it as playing from the start', async () => {
  const { music, audio, reports } = setup();
  await music.play({ kind: 'album', item: ALBUM });
  audio.now = 5000;
  music.pause();
  music.previous();
  await flush();
  assert.equal(music.state(), 'playing');
  const last = reports().pop();
  assert.deepEqual([last.state, last.time, last.playQueueItemID], ['playing', '0', '1001']);
});

test('stopping reports stopped at the position reached', async () => {
  const { music, audio, reports } = setup();
  await music.play({ kind: 'album', item: ALBUM });
  audio.now = 7000;
  music.stop();
  await flush();
  const last = reports().pop();
  assert.equal(last.state, 'stopped');
  assert.equal(last.time, '7000');
  assert.equal(last.playQueueItemID, '1001');
});

test('stopping with nothing playing reports nothing', async () => {
  const { music, reports } = setup();
  music.stop();
  await flush();
  assert.equal(reports().length, 0);
});

test('a report goes out every 10 s while a track plays, and stops after a stop', async () => {
  const { music, audio, timers, reports } = setup();
  await music.play({ kind: 'album', item: ALBUM });
  assert.deepEqual(
    [...timers.intervals.values()].map(i => i.ms),
    [10000],
  );
  audio.now = 10000;
  timers.tick();
  music.pause();
  audio.now = 14000;
  timers.tick();
  await flush();
  assert.deepEqual(
    reports().map(r => [r.state, r.time]),
    [
      ['playing', '0'],
      ['playing', '10000'],
      ['paused', '10000'],
      ['paused', '14000'],
    ],
  );
  music.stop();
  assert.equal(timers.intervals.size, 0);
});

test('skipping to the next track stops the old one in the timeline, starts the new one, and scrobbles nothing', async () => {
  const { music, audio, plex, reports } = setup();
  await music.play({ kind: 'album', item: ALBUM });
  audio.now = 3000;
  await music.next();
  await flush();
  assert.deepEqual(
    reports().map(r => [r.state, r.ratingKey, r.time, r.playQueueItemID]),
    [
      ['playing', '501', '0', '1001'],
      ['stopped', '501', '3000', '1001'],
      ['playing', '502', '0', '1002'],
    ],
  );
  assert.equal(plex.calls.filter(c => c.path === '/:/scrobble').length, 0);
});

test('a track that ends reports stopped at its full length and is scrobbled once when the server did not count it', async () => {
  const { music, audio, plex, reports } = setup();
  await music.play({ kind: 'album', item: ALBUM });
  audio.now = 1; // the player's clock has reset by the end
  await audio.listener.onEnd();
  await flush();
  assert.deepEqual(
    reports().map(r => [r.state, r.ratingKey, r.time]),
    [
      ['playing', '501', '0'],
      ['stopped', '501', String(ITEM.duration)],
      ['playing', '502', '0'],
    ],
  );
  const scrobbles = plex.calls.filter(c => c.path === '/:/scrobble');
  assert.equal(scrobbles.length, 1);
  assert.equal(scrobbles[0].method, 'PUT');
  assert.deepEqual(scrobbles[0].params, { identifier: 'com.plexapp.plugins.library', key: '501' });
});

test('a track the timeline already counted at its end is not scrobbled', async () => {
  const { music, audio, plex } = setup({ timelineAnswer: 'complete' });
  await music.play({ kind: 'album', item: ALBUM });
  await audio.listener.onEnd();
  await flush();
  assert.equal(plex.calls.filter(c => c.path === '/:/scrobble').length, 0);
});

// Probe rows 18 and 21: the server counts a play once a `playing` report passes 90 %, and a scrobble counts it again.
test('a track the server counted in a 10 s report is not scrobbled at its end', async () => {
  const { music, audio, timers, plex } = setup({
    timelineAnswer: p => (p.state === 'playing' && Number(p.time) > 0 ? 'complete' : 'ignore'),
  });
  await music.play({ kind: 'album', item: ALBUM });
  audio.now = ITEM.duration * 0.95;
  timers.tick();
  await flush();
  await audio.listener.onEnd();
  await flush();
  assert.equal(plex.calls.filter(c => c.path === '/:/scrobble').length, 0);
});

test('reports that fail do not stop playback', async () => {
  const { music, audio } = setup({ failReports: true });
  await music.play({ kind: 'album', item: ALBUM });
  music.pause();
  music.resume();
  await audio.listener.onEnd(); // reports stopped, then scrobbles; both fail
  await flush();
  assert.equal(music.state(), 'playing');
  assert.equal(music.current().title, 'Track 2');
  music.stop();
  assert.equal(music.state(), 'stopped');
});

test('shuffle on asks the server to shuffle the queue, keeps the current track, and Up next shows the new order', async () => {
  const { music, plex } = setup();
  await music.play({ kind: 'album', item: ALBUM });
  assert.equal(music.shuffled(), false);
  await music.toggleShuffle();
  const put = plex.calls.filter(c => c.method === 'PUT').map(c => c.path);
  assert.deepEqual(put, ['/playQueues/77/shuffle']);
  assert.equal(music.shuffled(), true);
  assert.equal(music.current().title, 'Track 1');
  assert.deepEqual(
    music.upNext().map(t => t.title),
    ['Track 7', 'Track 6', 'Track 5', 'Track 4', 'Track 3', 'Track 2'],
  );
});

test('shuffle off asks the server to unshuffle; the current track plays on and Up next is in album order again', async () => {
  const { music, plex, audio } = setup();
  await music.play({ kind: 'album', item: ALBUM, shuffle: true });
  assert.equal(music.shuffled(), true);
  await audio.listener.onEnd(); // Track 2 plays; its timeline report moves the server selection to it
  await music.toggleShuffle();
  assert.deepEqual(
    plex.calls.filter(c => c.method === 'PUT' && c.path.startsWith('/playQueues')).map(c => c.path),
    ['/playQueues/77/unshuffle'],
  );
  assert.equal(music.shuffled(), false);
  assert.equal(music.current().title, 'Track 2');
  assert.deepEqual(
    music.upNext().map(t => t.title),
    ['Track 3', 'Track 4', 'Track 5', 'Track 6', 'Track 7'],
  );
});

test('repeat cycles off, all, one, off and tells listeners', async () => {
  const { music } = setup();
  await music.play({ kind: 'album', item: ALBUM });
  let heard = 0;
  music.onChange(() => heard++);
  const seen = [music.repeat()];
  for (let n = 0; n < 3; n++) {
    music.cycleRepeat();
    seen.push(music.repeat());
  }
  assert.deepEqual(seen, ['off', 'all', 'one', 'off']);
  assert.equal(heard, 3);
});

test('with repeat all, the end of the last track resets the queue on the server and plays its first item', async () => {
  const { music, plex, audio } = setup();
  await music.play({ kind: 'album', item: ALBUM, track: { key: '/library/metadata/507' } });
  music.cycleRepeat();
  await audio.listener.onEnd();
  const queueCalls = plex.calls.filter(c => c.path.startsWith('/playQueues/')).map(c => c.method + ' ' + c.path);
  assert.deepEqual(queueCalls, ['PUT /playQueues/77/reset', 'GET /playQueues/77']);
  assert.equal(music.current().title, 'Track 1');
  assert.equal(audio.opened.at(-1), 'http://pms:32400/library/parts/1/file.mp3?X-Plex-Token=tok');
  assert.deepEqual(
    music.upNext().map(t => t.title),
    ['Track 2', 'Track 3', 'Track 4', 'Track 5', 'Track 6', 'Track 7'],
  );
});

test('with repeat all, Next on the last track also plays the first item', async () => {
  const { music } = setup();
  await music.play({ kind: 'album', item: ALBUM, track: { key: '/library/metadata/507' } });
  music.cycleRepeat();
  await music.next();
  assert.equal(music.current().title, 'Track 1');
});

test('with repeat one, the end of a track opens it again and makes no queue call', async () => {
  const { music, plex, audio } = setup();
  await music.play({ kind: 'album', item: ALBUM });
  music.cycleRepeat();
  music.cycleRepeat();
  await audio.listener.onEnd();
  assert.deepEqual(audio.opened, [
    'http://pms:32400/library/parts/1/file.mp3?X-Plex-Token=tok',
    'http://pms:32400/library/parts/1/file.mp3?X-Plex-Token=tok',
  ]);
  assert.equal(music.current().title, 'Track 1');
  assert.equal(plex.calls.filter(c => c.path.startsWith('/playQueues/')).length, 0);
});

test('rating the current track 1 star sends rating 2 and 5 stars send 10, with its key and the library identifier', async () => {
  const { music, plex } = setup();
  await music.play({ kind: 'album', item: ALBUM });
  assert.equal(music.stars(), 0);
  await music.rate(1);
  await music.rate(5);
  const rates = plex.calls.filter(c => c.path === '/:/rate');
  assert.deepEqual(
    rates.map(c => [c.method, c.params.identifier, c.params.key, c.params.rating]),
    [
      ['PUT', 'com.plexapp.plugins.library', '501', '2'],
      ['PUT', 'com.plexapp.plugins.library', '501', '10'],
    ],
  );
  assert.equal(music.stars(), 5);
});

test('a rating the server refuses restores the old rating and rejects', async () => {
  const { music } = setup({ failRate: true });
  await music.play({ kind: 'album', item: ALBUM });
  music.current().userRating = 6;
  await assert.rejects(music.rate(2));
  assert.equal(music.stars(), 3);
});

test('with repeat one, a track the server counted in a 10 s report is not scrobbled when it ends and plays again', async () => {
  const { music, audio, timers, plex } = setup({
    timelineAnswer: p => (p.state === 'playing' && Number(p.time) > 0 ? 'complete' : 'ignore'),
  });
  await music.play({ kind: 'album', item: ALBUM });
  music.cycleRepeat();
  music.cycleRepeat();
  audio.now = ITEM.duration * 0.95;
  timers.tick();
  await flush();
  await audio.listener.onEnd();
  await flush();
  assert.equal(plex.calls.filter(c => c.path === '/:/scrobble').length, 0);
});

test('with repeat all, a failed window read in the middle of the queue stops playback; it does not restart the queue', async () => {
  // 40 tracks: the POST answer holds tracks 1-11, and the window read that Track 1 starts fails.
  const { music, plex, audio } = setup({ tracks: 40, failReads: true });
  await music.play({ kind: 'album', item: ALBUM });
  music.cycleRepeat();
  for (let n = 1; n < 12; n++) await audio.listener.onEnd();
  assert.equal(plex.calls.filter(c => c.path === '/playQueues/77/reset').length, 0);
  assert.equal(music.state(), 'stopped');
});

test('a shuffle answer that lands after Next keeps the track that plays now; Up next follows it in the new order', async () => {
  const { music, plex, audio } = setup({ holdShuffle: true });
  await music.play({ kind: 'album', item: ALBUM });
  const shuffling = music.toggleShuffle();
  await music.next(); // Track 2 plays while the shuffle is pending
  await plex.release();
  await shuffling;
  assert.equal(music.current().title, 'Track 2');
  assert.equal(audio.opened.at(-1), 'http://pms:32400/library/parts/2/file.mp3?X-Plex-Token=tok');
  assert.deepEqual(
    music.upNext().map(t => t.title),
    ['Track 7', 'Track 6', 'Track 5', 'Track 4', 'Track 3', 'Track 1'],
  );
});

test('a shuffle while the server selection lags the current track keeps playing the current track', async () => {
  // Timeline reports fail, so the server still selects Track 1 while Track 20 plays.
  const { music } = setup({ tracks: 40, failReports: true });
  await music.play({ kind: 'album', item: ALBUM });
  await new Promise(resolve => setImmediate(resolve)); // the first window read lands: tracks 1-51
  music.jump(1020);
  await music.toggleShuffle();
  assert.equal(music.state(), 'playing');
  assert.equal(music.current().title, 'Track 20');
});

test('a window read sent before a shuffle does not put back the old order', async () => {
  const { music, plex } = setup({ tracks: 40, holdReads: true });
  await music.play({ kind: 'album', item: ALBUM }); // a window read is pending
  const shuffling = music.toggleShuffle();
  await new Promise(resolve => setImmediate(resolve));
  await plex.release();
  await plex.release();
  await shuffling;
  assert.equal(music.upNext()[0].title, 'Track 40');
});

test('a second Shuffle press while the first is pending sends nothing more', async () => {
  const { music, plex } = setup({ holdShuffle: true });
  await music.play({ kind: 'album', item: ALBUM });
  const first = music.toggleShuffle();
  const second = music.toggleShuffle();
  await plex.release();
  await Promise.all([first, second]);
  assert.deepEqual(
    plex.calls.filter(c => c.method === 'PUT' && c.path.startsWith('/playQueues')).map(c => c.path),
    ['/playQueues/77/shuffle'],
  );
  assert.equal(music.shuffled(), true);
});

test('Pause in the gap after a track ends, while the next window loads, pauses without throwing', async () => {
  // 40 tracks: Track 11 is the last held item when the read that Track 1 started is held back.
  const { music, audio, plex } = setup({ tracks: 40, holdReads: true });
  await music.play({ kind: 'album', item: ALBUM });
  for (let n = 1; n < 11; n++) await audio.listener.onEnd();
  const ending = audio.listener.onEnd(); // Track 11 ends; the session waits for the window
  assert.doesNotThrow(() => music.pause());
  assert.doesNotThrow(() => music.resume());
  await plex.release();
  await plex.release();
  await ending;
  assert.equal(music.current().title, 'Track 12');
});

test('a window read that lands after a rating keeps the new rating', async () => {
  const { music, plex } = setup({ tracks: 40, holdReads: true });
  await music.play({ kind: 'album', item: ALBUM }); // a window read is pending
  await music.rate(4);
  await plex.release();
  assert.equal(music.stars(), 4);
});

test('when an earlier rating fails after a later one saved, the later rating stays', async () => {
  const { music } = setup();
  await music.play({ kind: 'album', item: ALBUM });
  const server = { fail: null };
  const realFetch = globalThis.fetch;
  // The first rating waits and then fails; the second succeeds at once.
  globalThis.fetch = async (url, init = {}) => {
    const u = new URL(String(url));
    if (u.pathname === '/:/rate' && u.searchParams.get('rating') === '2') {
      await new Promise(resolve => {
        server.fail = resolve;
      });
      return { ok: false, status: 500, text: async () => '' };
    }
    return realFetch(url, init);
  };
  const first = music.rate(1);
  await music.rate(5);
  server.fail();
  await assert.rejects(first);
  assert.equal(music.stars(), 5);
});

test('when the read after a shuffle fails, Up next shows the order the shuffle answer holds', async () => {
  const { music } = setup({ failReads: true });
  await music.play({ kind: 'album', item: ALBUM });
  await music.toggleShuffle();
  assert.deepEqual(
    music.upNext().map(t => t.title),
    ['Track 7', 'Track 6', 'Track 5', 'Track 4', 'Track 3', 'Track 2'],
  );
});

test('a shuffle still pending from an earlier queue does not block Shuffle on a new queue', async () => {
  const { music, plex } = setup({ holdShuffle: true });
  await music.play({ kind: 'album', item: ALBUM });
  music.toggleShuffle(); // never answered before the new play
  await music.play({ kind: 'album', item: ALBUM });
  music.toggleShuffle();
  assert.equal(plex.calls.filter(c => c.method === 'PUT' && c.path === '/playQueues/77/shuffle').length, 2);
  await plex.release();
});

// The entry names item 1002; the server's selection (item 1003) moved on with the last timeline report, and wins.
const ENTRY = { queueId: 77, itemId: 1002, userId: 9, serverId: 'm1', title: 'Track 3', artist: 'Marlow Quay' };

test('a queue stored for this user and server can be resumed: it names its track, and nothing plays yet', () => {
  const { music } = setup({ entry: ENTRY, stored: true });
  assert.deepEqual(music.resumable(), { title: 'Track 3', grandparentTitle: 'Marlow Quay' });
  assert.equal(music.state(), 'stopped');
});

test('a queue stored for another user or another server is ignored and cleared', () => {
  for (const entry of [
    { ...ENTRY, userId: 10 },
    { ...ENTRY, serverId: 'm2' },
  ]) {
    const { music, store } = setup({ entry, stored: true });
    assert.equal(music.resumable(), null);
    assert.equal(store.get('musicQueue'), undefined);
  }
});

test('resuming reads the stored queue around its selected item and plays that item', async () => {
  const { music, plex, audio } = setup({ entry: ENTRY, stored: true });
  await music.resumeStored();
  const reads = plex.calls.filter(c => c.path === '/playQueues/77').map(c => c.method + ' ' + JSON.stringify(c.params));
  assert.deepEqual(reads, ['GET {"window":"50"}']);
  assert.equal(music.current().title, 'Track 3');
  assert.deepEqual(audio.opened, ['http://pms:32400/library/parts/3/file.mp3?X-Plex-Token=tok']);
  assert.deepEqual(
    music.upNext().map(t => t.title),
    ['Track 4', 'Track 5', 'Track 6', 'Track 7'],
  );
});

test('a stored queue the server no longer has (404) is cleared, and listeners hear it', async () => {
  const { music, store, audio } = setup({ entry: ENTRY });
  let heard = 0;
  music.onChange(() => heard++);
  await music.resumeStored();
  assert.equal(store.get('musicQueue'), undefined);
  assert.equal(music.resumable(), null);
  assert.equal(heard, 1);
  assert.deepEqual(audio.opened, []);
});

test('a resumed queue keeps its source: isSource is true for the album it was made from', async () => {
  const { music } = setup();
  await music.play({ kind: 'album', item: ALBUM });
  music.stop();
  assert.equal(music.isSource('album', ALBUM.ratingKey), false);
  await music.resumeStored();
  assert.equal(music.isSource('album', ALBUM.ratingKey), true);
  assert.equal(music.isSource('album', 'other'), false);
});

test('resuming an old stored entry with a kind and a title but no key does not throw and names no source item', async () => {
  const { music } = setup({ entry: { ...ENTRY, kind: 'album', from: 'Old Album' }, stored: true });
  await music.resumeStored();
  assert.equal(music.state(), 'playing');
  assert.equal(music.isSource('album', ALBUM.ratingKey), false);
  assert.equal(music.isSource('album', undefined), false);
});

// Track 2 has a codec this device cannot play; the others play directly.
const NOT_TRACK_2 = item => item.title !== 'Track 2';
const transcodeCalls = plex => plex.calls.filter(c => c.path.startsWith('/audio/:/transcode/universal/'));

test('a track the device cannot play asks the server for an mp3 transcode, after a decision for the same session', async () => {
  const { music, plex, audio } = setup({ canPlay: NOT_TRACK_2 });
  await music.play({ kind: 'album', item: ALBUM });
  assert.equal(transcodeCalls(plex).length, 0); // Track 1 plays directly
  await music.next();
  await flush();
  const [decision] = transcodeCalls(plex);
  assert.equal(decision.path, '/audio/:/transcode/universal/decision');
  assert.equal(decision.params.path, '/library/metadata/502');
  assert.equal(decision.params.protocol, 'http');
  assert.match(decision.params['X-Plex-Client-Profile-Extra'], /type=musicProfile.*protocol=http.*container=mp3.*audioCodec=mp3/);
  const opened = new URL(audio.opened.at(-1));
  assert.equal(opened.pathname, '/audio/:/transcode/universal/start.mp3');
  assert.equal(opened.searchParams.get('session'), decision.params.session);
  assert.equal(opened.searchParams.get('X-Plex-Token'), 'tok');
});

test('leaving a transcoded track stops its transcode session on the server', async () => {
  const { music, plex } = setup({ canPlay: NOT_TRACK_2 });
  await music.play({ kind: 'album', item: ALBUM });
  await music.next();
  await flush();
  const session = transcodeCalls(plex)[0].params.session;
  await music.next(); // Track 3 plays directly
  await flush();
  const stops = transcodeCalls(plex).filter(c => c.path.endsWith('/stop'));
  assert.deepEqual(
    stops.map(c => c.params.session),
    [session],
  );
});

test('a playback error shows "Can\'t play on this device" and plays the next item', async () => {
  const { music, audio } = setup();
  await music.play({ kind: 'album', item: ALBUM });
  audio.listener.onError('decode failed');
  await flush();
  assert.equal(music.notice(), "Can't play on this device");
  assert.equal(music.current().title, 'Track 2');
});

test('a transcode the server refuses counts as a playback error: the message shows and the next item plays', async () => {
  const { music } = setup({ canPlay: NOT_TRACK_2, refuseTranscode: true });
  await music.play({ kind: 'album', item: ALBUM });
  await music.next();
  await flush();
  assert.equal(music.notice(), "Can't play on this device");
  assert.equal(music.current().title, 'Track 3');
});

test('three errors in a row stop playback, and the message stays', async () => {
  const { music, audio } = setup();
  await music.play({ kind: 'album', item: ALBUM });
  for (let n = 0; n < 3; n++) {
    audio.listener.onError('decode failed');
    await flush();
  }
  assert.equal(music.state(), 'stopped');
  assert.equal(music.notice(), "Can't play on this device");
});

test('a track that plays to its end clears the message and the count of errors', async () => {
  const { music, audio } = setup();
  await music.play({ kind: 'album', item: ALBUM });
  audio.listener.onError('decode failed');
  audio.listener.onError('decode failed');
  await flush();
  await audio.listener.onEnd(); // Track 3 played to its end
  assert.equal(music.notice(), '');
  audio.listener.onError('decode failed');
  audio.listener.onError('decode failed');
  await flush();
  assert.equal(music.state(), 'playing');
});

test('a resume while a new play waits for its queue does nothing; the new play wins', async () => {
  const { music, plex } = setup({ entry: ENTRY, stored: true });
  const playing = music.play({ kind: 'album', item: ALBUM });
  await music.resumeStored();
  await playing;
  assert.equal(music.current().title, 'Track 1');
  assert.equal(plex.calls.filter(c => c.method === 'GET' && c.path === '/playQueues/77').length, 0);
});

const STATION = { key: '/library/sections/5/stations/1', type: 'playlist', title: 'Library Radio', radio: '1' };

test('playing a station makes an audio queue from its key, and the queue is continuous', async () => {
  const { music, plex } = setup();
  await music.play({ kind: 'station', item: STATION });
  const post = plex.calls.find(c => c.method === 'POST');
  assert.equal(post.params.uri, 'server://m1/com.plexapp.plugins.library/library/sections/5/stations/1');
  assert.equal(post.params.playlistID, undefined);
  assert.equal(music.continuous(), true);
  assert.equal(music.source().item.title, 'Library Radio');
});

test('a station queue reads more items near the end of what it holds, even when the answer looks like the end', async () => {
  // 7 items: an album queue of this size makes no read; a station's server adds items on each read (probe.md row 17).
  const { music, plex, audio } = setup();
  await music.play({ kind: 'station', item: STATION });
  await audio.listener.onEnd();
  assert.ok(plex.calls.some(c => c.path === '/playQueues/77' && c.params.window === '50'));
});

test('repeat-one does not apply to a station: the next item plays', async () => {
  const { music, audio } = setup();
  await music.play({ kind: 'station', item: STATION });
  music.cycleRepeat();
  music.cycleRepeat(); // repeat-one
  await audio.listener.onEnd();
  assert.equal(music.current().title, 'Track 2');
});

test('a station the server will not make a queue for shows "Can\'t play on this device"', async () => {
  const { music } = setup();
  globalThis.fetch = async () => ({ ok: false, status: 403, text: async () => '' });
  await assert.rejects(music.play({ kind: 'station', item: STATION }));
  assert.equal(music.notice(), "Can't play on this device");
});

test('a stop while a play waits for its queue does not block a later resume', async () => {
  const { music, plex } = setup({ entry: ENTRY, stored: true });
  const playing = music.play({ kind: 'album', item: ALBUM });
  music.stop();
  await playing;
  await music.resumeStored();
  assert.ok(plex.calls.some(c => c.method === 'GET' && c.path === '/playQueues/77'));
});

test('the error message and count end when the user stops or moves on: errors count only in a row', async () => {
  const { music, audio } = setup();
  await music.play({ kind: 'album', item: ALBUM });
  audio.listener.onError('decode failed'); // Track 1 fails; Track 2 plays
  audio.listener.onError('decode failed'); // Track 2 fails; Track 3 plays
  await flush();
  await music.next(); // the user moves on: Track 4
  assert.equal(music.notice(), '');
  audio.listener.onError('decode failed'); // Track 4 fails: one in a row
  await flush();
  assert.equal(music.state(), 'playing');
  music.stop();
  assert.equal(music.notice(), '');
});

test('leave() stops music and forgets the ratings, repeat and message of the user who leaves; the stored queue stays', async () => {
  const { music, store } = setup();
  await music.play({ kind: 'album', item: ALBUM });
  await music.rate(5);
  music.cycleRepeat();
  music.leave();
  assert.equal(music.state(), 'stopped');
  assert.equal(music.repeat(), 'off');
  assert.equal(store.get('musicQueue').queueId, 77);
  await music.play({ kind: 'album', item: ALBUM });
  assert.equal(music.stars(), 0);
});

test('a skip to a track that needs a transcode stops the old track before the transcode is ready', async () => {
  const { music, audio } = setup({ canPlay: NOT_TRACK_2 });
  await music.play({ kind: 'album', item: ALBUM });
  const stopsBefore = audio.stops;
  music.next(); // Track 2: the decision has not answered yet
  assert.equal(audio.stops, stopsBefore + 1);
  await flush();
});

test('a stored station resumes as a station: continuous, with its name in "Playing from"', async () => {
  const { music } = setup({ entry: { ...ENTRY, kind: 'station', from: 'Library Radio', key: '/stations/1' }, stored: true });
  music.cycleRepeat();
  music.cycleRepeat(); // repeat-one, hidden for a station
  await music.resumeStored();
  assert.equal(music.continuous(), true);
  assert.deepEqual(music.source(), { kind: 'station', item: { title: 'Library Radio', ratingKey: '/stations/1' } });
});

test('a new play that fails leaves the queue that plays as it was, with no message', async () => {
  const { music, audio } = setup();
  await music.play({ kind: 'album', item: ALBUM });
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init = {}) =>
    init.method === 'POST' ? { ok: false, status: 500, text: async () => '' } : realFetch(url, init);
  await assert.rejects(music.play({ kind: 'station', item: STATION }));
  assert.equal(music.notice(), '');
  assert.equal(music.continuous(), false);
  await audio.listener.onEnd();
  assert.equal(music.current().title, 'Track 2');
});

test('a pause while a transcode is prepared keeps the track paused when it opens', async () => {
  const { music, audio } = setup({ canPlay: NOT_TRACK_2 });
  await music.play({ kind: 'album', item: ALBUM });
  music.next(); // Track 2 needs a transcode
  music.pause();
  await flush();
  assert.equal(music.state(), 'paused');
  assert.equal(audio.order.at(-1), 'pause'); // the transcode opened, then paused
});

test('the old queue ending on its own while a new play waits does not drop the new play', async () => {
  const { music, audio } = setup({ tracks: 1 });
  await music.play({ kind: 'album', item: ALBUM });
  const playing = music.play({ kind: 'artist', item: { ratingKey: '32223' } });
  await audio.listener.onEnd(); // the old queue's only track ends: the session stops itself
  await playing;
  assert.equal(music.current().title, 'Track 1');
  assert.equal(music.source().kind, 'artist');
});

test('when the server refuses to shuffle a queue, a new shuffled queue starts from the playing track', async () => {
  const { music, plex } = setup({ refuseShuffle: true });
  await music.play({ kind: 'album', item: ALBUM });
  await music.next(); // Track 2
  await music.toggleShuffle();
  const posts = plex.calls.filter(c => c.method === 'POST' && c.path === '/playQueues');
  assert.equal(posts.length, 2);
  assert.equal(posts[1].params.uri, 'server://m1/com.plexapp.plugins.library/library/metadata/32270');
  assert.equal(posts[1].params.key, '/library/metadata/502');
  assert.equal(posts[1].params.shuffle, '1');
  assert.equal(music.shuffled(), true);
  assert.equal(music.current().title, 'Track 2');
});

test('a play sets the source and the state loading on the press, before the queue returns; one change on the press and one when the track starts', async () => {
  const { music, audio } = setup();
  let changes = 0;
  music.onChange(() => changes++);
  assert.equal(music.isSource('album', '32270'), false);
  const playing = music.play({ kind: 'album', item: ALBUM });
  assert.equal(music.state(), 'loading');
  assert.equal(music.isSource('album', '32270'), true);
  assert.equal(music.isSource('album', '999'), false);
  assert.equal(music.isSource('artist', '32270'), false);
  assert.equal(changes, 1);
  await playing;
  assert.equal(music.state(), 'playing');
  assert.equal(changes, 2);
  assert.equal(audio.opened.length, 1);
});

test('isSource holds while playing and paused, and is false after stop', async () => {
  const { music } = setup();
  await music.play({ kind: 'album', item: ALBUM });
  assert.equal(music.isSource('album', '32270'), true);
  music.pause();
  assert.equal(music.state(), 'paused');
  assert.equal(music.isSource('album', '32270'), true);
  music.stop();
  assert.equal(music.state(), 'stopped');
  assert.equal(music.isSource('album', '32270'), false);
});

test('a station is the source by its key', async () => {
  const { music } = setup();
  const playing = music.play({ kind: 'station', item: { key: '/library/sections/5/stations/1', title: 'Radio' } });
  assert.equal(music.isSource('station', '/library/sections/5/stations/1'), true);
  await playing.catch(() => {});
});

test('a stop while the queue loads cancels the play: the state goes back to stopped and nothing plays', async () => {
  const { music, audio } = setup();
  let changes = 0;
  const playing = music.play({ kind: 'album', item: ALBUM });
  music.onChange(() => changes++);
  music.stop();
  assert.equal(music.state(), 'stopped');
  assert.equal(music.isSource('album', '32270'), false);
  assert.equal(changes, 1);
  await playing;
  assert.equal(music.state(), 'stopped');
  assert.deepEqual(audio.opened, []);
});

test('a play that fails while loading goes back to stopped and clears the source', async () => {
  const { music } = setup();
  globalThis.fetch = async () => ({ ok: false, status: 500, text: async () => '' });
  await assert.rejects(music.play({ kind: 'album', item: ALBUM }));
  assert.equal(music.state(), 'stopped');
  assert.equal(music.isSource('album', '32270'), false);
});

test('a play while music plays moves the source and the state to the new play on the press', async () => {
  const { music } = setup();
  await music.play({ kind: 'album', item: ALBUM });
  const other = { ratingKey: '777', title: 'Other' };
  const playing = music.play({ kind: 'album', item: other });
  assert.equal(music.state(), 'loading');
  assert.equal(music.isSource('album', '777'), true);
  assert.equal(music.isSource('album', '32270'), false);
  await playing;
  assert.equal(music.state(), 'playing');
  assert.equal(music.isSource('album', '777'), true);
});

test('isPlayingSource is true for the source that loads or plays, and false once it is paused or stopped', async () => {
  const { music } = setup();
  assert.equal(music.isPlayingSource('album', '32270'), false);
  const playing = music.play({ kind: 'album', item: ALBUM });
  assert.equal(music.isPlayingSource('album', '32270'), true);
  await playing;
  assert.equal(music.isPlayingSource('album', '32270'), true);
  assert.equal(music.isPlayingSource('album', '999'), false);
  music.pause();
  assert.equal(music.isPlayingSource('album', '32270'), false);
  music.resume();
  assert.equal(music.isPlayingSource('album', '32270'), true);
  music.stop();
  assert.equal(music.isPlayingSource('album', '32270'), false);
});

test('toggle cancels a load, resumes a paused track and pauses a playing one', async () => {
  const { music } = setup();
  const loading = music.play({ kind: 'album', item: ALBUM });
  music.toggle();
  assert.equal(music.state(), 'stopped');
  await loading.catch(() => {});
  await music.play({ kind: 'album', item: ALBUM });
  music.toggle();
  assert.equal(music.state(), 'paused');
  music.toggle();
  assert.equal(music.state(), 'playing');
});

test('a play that fails while music plays leaves the old source and the state playing', async () => {
  const { music } = setup();
  await music.play({ kind: 'album', item: ALBUM });
  globalThis.fetch = async () => ({ ok: false, status: 500, text: async () => '' });
  await assert.rejects(music.play({ kind: 'album', item: { ratingKey: '777', title: 'Other' } }));
  assert.equal(music.state(), 'playing');
  assert.equal(music.isSource('album', '32270'), true);
  assert.equal(music.isSource('album', '777'), false);
});

test('currentAlbumKey is the album of the current track while it plays or pauses, follows a track from another album, and is null after stop', async () => {
  const { music } = setup();
  assert.equal(music.currentAlbumKey(), null);
  await music.play({ kind: 'artist', item: { ratingKey: '32223' } });
  assert.equal(music.currentAlbumKey(), ITEM.parentRatingKey);
  music.pause();
  assert.equal(music.currentAlbumKey(), ITEM.parentRatingKey);
  music.resume();
  await music.jump(1004);
  assert.equal(music.currentAlbumKey(), 'album-two');
  music.stop();
  assert.equal(music.currentAlbumKey(), null);
});
