import assert from 'node:assert/strict';
import { test } from 'node:test';
import { capabilitiesFor } from '../app/js/platform/capabilities.js';
import { createPlayback } from '../app/js/playback/session.js';

// --- fakes ---------------------------------------------------------------

function fakeClock() {
  let t = 1000;
  let nextId = 1;
  const timers = new Map();
  return {
    now: () => t,
    setTimeout: (fn, ms) => timers.set(nextId, { fn, at: t + ms, every: 0 }) && nextId++,
    setInterval: (fn, ms) => timers.set(nextId, { fn, at: t + ms, every: ms }) && nextId++,
    clearTimeout: id => timers.delete(id),
    clearInterval: id => timers.delete(id),
    tick(ms) {
      const end = t + ms;
      for (;;) {
        let due = null;
        for (const [id, x] of timers) if (x.at <= end && (!due || x.at < due[1].at)) due = [id, x];
        if (!due) break;
        t = due[1].at;
        if (due[1].every) due[1].at += due[1].every;
        else timers.delete(due[0]);
        due[1].fn();
      }
      t = end;
    },
  };
}

function fakePlayer(tracks) {
  const p = {
    calls: [],
    clock: 0,
    listener: null,
    failNextPrepare: null,
    open(url, opts) {
      p.calls.push(['open', url, opts]);
    },
    async prepare() {
      p.calls.push(['prepare']);
      if (p.failNextPrepare) {
        const msg = p.failNextPrepare;
        p.failNextPrepare = null;
        throw new Error(msg);
      }
    },
    play: () => p.calls.push(['play']),
    pause: () => p.calls.push(['pause']),
    async seek(ms) {
      p.calls.push(['seek', ms]);
    },
    time: () => p.clock,
    tracks: () => tracks || { audio: [], text: [] },
    selectAudio: i => p.calls.push(['selectAudio', i]),
    selectText: i => p.calls.push(['selectText', i]),
    close: () => p.calls.push(['close']),
    destroy: () => p.calls.push(['destroy']),
    suspend: () => p.calls.push(['suspend']),
    restore: () => p.calls.push(['restore']),
    of: name => p.calls.filter(c => c[0] === name),
  };
  return p;
}

function stream(streamType, id, codec, extra) {
  return { streamType, id, codec, ...extra };
}

function makeItem(over, streams) {
  return {
    ratingKey: '100',
    title: 'Movie',
    type: 'movie',
    duration: 600000,
    viewOffset: 0,
    Media: [
      {
        container: 'mkv',
        videoCodec: 'h264',
        videoResolution: '1080',
        Part: [
          {
            id: 7,
            key: '/library/parts/7/file.mkv',
            Stream: streams || [stream(1, 11, 'h264'), stream(2, 21, 'aac', { selected: true })],
          },
        ],
      },
    ],
    ...over,
  };
}

function fakeServer(item, extra = {}) {
  const s = {
    calls: [],
    url: (path, params) => 'direct:' + path + (params ? JSON.stringify(params) : ''),
    metadata: async () => item,
    async startTranscode(it, opts) {
      s.calls.push(['startTranscode', opts]);
      return 'hls:' + opts.offsetMs;
    },
    sidecarText: async key => {
      s.calls.push(['sidecarText', key]);
      return '1\n00:00:01,000 --> 00:00:02,000\nHello\n';
    },
    timeline: p => s.calls.push(['timeline', p]),
    selectStreams: (partId, o) => s.calls.push(['selectStreams', partId, o]),
    stopTranscode: id => s.calls.push(['stopTranscode', id]),
    children: async () => [],
    of: name => s.calls.filter(c => c[0] === name),
    ...extra,
  };
  return s;
}

function setup({ item = makeItem(), caps = capabilitiesFor('6.5'), tracks, server, mute = false } = {}) {
  const clock = fakeClock();
  const player = fakePlayer(tracks);
  const srv = server || fakeServer(item);
  const events = { time: [], buffering: [], pause: [], subtitle: [], ended: 0, errors: [], loaded: [] };
  const listener = {
    onLoaded: s => events.loaded.push(s),
    onTime: p => events.time.push(p),
    onBuffering: on => events.buffering.push(on),
    onPause: p => events.pause.push(p),
    onSubtitle: t => events.subtitle.push(t),
    onEnded: () => events.ended++,
    onError: m => events.errors.push(m),
  };
  const playback = createPlayback(
    {
      server: srv,
      createPlayer: l => {
        player.listener = l;
        return player;
      },
      caps,
      timers: clock,
      id: 'sess-1',
      muteTimeline: () => mute,
    },
    listener,
  );
  return { playback, player, server: srv, clock, events, item };
}

// --- tests ---------------------------------------------------------------

test('a direct start opens server.url and seeks to the offset', async () => {
  const { playback, player } = setup();
  await playback.start({ ratingKey: '100' }, { offset: 90000 });
  assert.deepEqual(player.of('open')[0].slice(0, 2), ['open', 'direct:/library/parts/7/file.mkv']);
  assert.deepEqual(player.of('seek'), [['seek', 90000]]);
  assert.equal(playback.state.mode, 'direct');
  assert.equal(playback.state.started, true);
});

test('an HLS start calls startTranscode with the offset and the audio stream id', async () => {
  const item = makeItem({}, [stream(1, 11, 'h264'), stream(2, 22, 'dts', { selected: true })]);
  const { playback, player, server } = setup({ item });
  await playback.start({ ratingKey: '100' }, { offset: 45000 });
  const [, opts] = server.of('startTranscode')[0];
  assert.equal(opts.offsetMs, 45000);
  assert.equal(opts.audioStreamID, 22);
  assert.equal(opts.session, 'sess-1');
  assert.equal(player.of('open')[0][1], 'hls:45000');
  assert.equal(playback.state.mode, 'hls');
  assert.deepEqual(player.of('seek'), []);
});

test('a direct failure falls back once at the current position; a second failure calls onError', async () => {
  const { playback, player, server, events } = setup();
  await playback.start({ ratingKey: '100' }, { offset: 0 });
  player.listener.onTime(30000);
  player.listener.onError('decode failed');
  await new Promise(r => setImmediate(r));
  assert.equal(playback.state.mode, 'hls');
  assert.equal(server.of('startTranscode')[0][1].offsetMs, 30000);
  assert.deepEqual(events.errors, []);
  player.listener.onError('hls failed too');
  await new Promise(r => setImmediate(r));
  assert.deepEqual(events.errors, ['hls failed too']);
  assert.equal(server.of('startTranscode').length, 1);
});

test('seek in direct play calls player.seek without reopening', async () => {
  const { playback, player, events } = setup();
  await playback.start({ ratingKey: '100' }, { offset: 0 });
  await playback.seek(120000);
  assert.deepEqual(player.of('seek'), [['seek', 120000]]);
  assert.equal(player.of('open').length, 1);
  assert.equal(playback.state.position, 120000);
  // The open spinner, then the seek spinner.
  assert.deepEqual(events.buffering, [true, false, true, false]);
});

test('a direct seek while paused resumes playback', async () => {
  const { playback, player, events } = setup();
  await playback.start({ ratingKey: '100' }, { offset: 0 });
  playback.togglePause();
  await playback.seek(5000);
  assert.equal(playback.state.paused, false);
  assert.equal(player.of('play').length, 2);
  assert.deepEqual(events.pause, [true, false]);
});

test('seek in HLS reopens the stream at the target', async () => {
  const item = makeItem({}, [stream(1, 11, 'h264'), stream(2, 22, 'dts', { selected: true })]);
  const { playback, player, server } = setup({ item });
  await playback.start({ ratingKey: '100' }, { offset: 0 });
  await playback.seek(200000);
  assert.equal(server.of('startTranscode')[1][1].offsetMs, 200000);
  assert.equal(player.of('open')[1][1], 'hls:200000');
  assert.deepEqual(player.of('seek'), []);
  player.listener.onTime(5000);
  assert.equal(playback.state.position, 205000);
});

test('the timeline sends playing, paused and repeats every 10 s', async () => {
  const { playback, player, server, clock } = setup();
  await playback.start({ ratingKey: '100' }, { offset: 0 });
  const states = () => server.of('timeline').map(c => c[1].state);
  assert.deepEqual(states(), ['playing']);
  const first = server.of('timeline')[0][1];
  assert.equal(first.ratingKey, '100');
  assert.equal(first.key, '/library/metadata/100');
  assert.equal(first.duration, 600000);
  assert.equal(first['X-Plex-Session-Identifier'], 'sess-1');
  player.listener.onTime(9000);
  clock.tick(10000);
  assert.deepEqual(states(), ['playing', 'playing']);
  assert.equal(server.of('timeline')[1][1].time, 9000);
  playback.togglePause();
  assert.deepEqual(states(), ['playing', 'playing', 'paused']);
  clock.tick(10000);
  assert.deepEqual(states(), ['playing', 'playing', 'paused', 'paused']);
  clock.tick(20000);
  assert.equal(server.of('timeline').length, 6);
});

test('the timeline stays silent when muteTimeline is true', async () => {
  const { playback, server } = setup({ mute: true });
  await playback.start({ ratingKey: '100' }, { offset: 0 });
  assert.deepEqual(server.of('timeline'), []);
});

test('destroy in direct play sends stopped once and does not stop a transcode', async () => {
  const { playback, player, server, clock } = setup();
  await playback.start({ ratingKey: '100' }, { offset: 0 });
  player.listener.onTime(4000);
  playback.destroy();
  playback.destroy();
  const stopped = server.of('timeline').filter(c => c[1].state === 'stopped');
  assert.equal(stopped.length, 1);
  assert.equal(stopped[0][1].time, 4000);
  assert.deepEqual(server.of('stopTranscode'), []);
  assert.equal(player.of('destroy').length, 1);
  const before = server.of('timeline').length;
  clock.tick(30000);
  assert.equal(server.of('timeline').length, before);
});

test('destroy in HLS stops the transcode for the session', async () => {
  const item = makeItem({}, [stream(1, 11, 'h264'), stream(2, 22, 'dts', { selected: true })]);
  const { playback, server } = setup({ item });
  await playback.start({ ratingKey: '100' }, { offset: 0 });
  playback.destroy();
  assert.deepEqual(server.of('stopTranscode'), [['stopTranscode', 'sess-1']]);
});

test('destroy during the metadata fetch stops the start from opening the player', async () => {
  const { promise: gate, resolve: release } = Promise.withResolvers();
  const item = makeItem();
  const server = fakeServer(item, {
    metadata: async () => {
      await gate;
      return item;
    },
  });
  const { playback, player } = setup({ server });
  const started = playback.start({ ratingKey: '100' }, { offset: 0 });
  playback.destroy();
  release();
  await started;
  assert.deepEqual(player.of('open'), []);
});

test('the second Plex audio stream maps to the second player audio track', async () => {
  const item = makeItem({}, [stream(1, 11, 'h264'), stream(2, 21, 'aac'), stream(2, 22, 'ac3', { selected: true })]);
  const { playback, player } = setup({ item, tracks: { audio: [300, 301], text: [] } });
  await playback.start({ ratingKey: '100' }, { offset: 0 });
  assert.deepEqual(player.of('selectAudio'), [['selectAudio', 301]]);
});

function episodeServer() {
  const ep = (key, n) => ({ ratingKey: key, type: 'episode', index: n });
  const tree = {
    s1: [ep('e1', 1), ep('e2', 2)],
    s2: [ep('e3', 1), ep('e4', 2)],
    show: [
      { ratingKey: 'extras', type: 'collection' },
      { ratingKey: 's1', type: 'season' },
      { ratingKey: 's2', type: 'season' },
    ],
  };
  const make = key =>
    makeItem({ ratingKey: key, type: 'episode', parentRatingKey: key < 'e3' ? 's1' : 's2', grandparentRatingKey: 'show' });
  const server = fakeServer(null, { children: async key => tree[key] || [] });
  return { server, make };
}

test('next() gives the next episode in the season', async () => {
  const { server, make } = episodeServer();
  server.metadata = async () => make('e1');
  const { playback } = setup({ server });
  await playback.start({ ratingKey: 'e1' }, { offset: 0 });
  assert.equal((await playback.next()).ratingKey, 'e2');
});

test('next() gives the first episode of the next season after the last one', async () => {
  const { server, make } = episodeServer();
  server.metadata = async () => make('e2');
  const { playback } = setup({ server });
  await playback.start({ ratingKey: 'e2' }, { offset: 0 });
  assert.equal((await playback.next()).ratingKey, 'e3');
});

test('next() gives null after the last episode of the last season', async () => {
  const { server, make } = episodeServer();
  server.metadata = async () => make('e4');
  const { playback } = setup({ server });
  await playback.start({ ratingKey: 'e4' }, { offset: 0 });
  assert.equal(await playback.next(), null);
});

const AUDIO_PAIR = [stream(1, 11, 'h264'), stream(2, 21, 'aac', { selected: true }), stream(2, 22, 'ac3')];

test('choose in direct play saves the choice and remaps the audio without a reopen', async () => {
  const item = makeItem({}, AUDIO_PAIR);
  const { playback, player, server } = setup({ item, tracks: { audio: [300, 301], text: [] } });
  await playback.start({ ratingKey: '100' }, { offset: 0 });
  await playback.choose({ audio: playback.state.audioStreams[1] });
  assert.deepEqual(server.of('selectStreams'), [['selectStreams', 7, { audioStreamID: 22, subtitleStreamID: 0 }]]);
  assert.deepEqual(player.of('selectAudio').slice(-1), [['selectAudio', 301]]);
  assert.equal(player.of('open').length, 1);
  assert.equal(playback.state.audioStream.id, 22);
});

test('choose in HLS reopens for an audio change at the current position', async () => {
  const item = makeItem({}, [stream(1, 11, 'h264'), stream(2, 21, 'dts', { selected: true }), stream(2, 23, 'dts')]);
  const { playback, player, server } = setup({ item });
  await playback.start({ ratingKey: '100' }, { offset: 0 });
  player.listener.onTime(8000);
  await playback.choose({ audio: playback.state.audioStreams[1] });
  assert.equal(player.of('open').length, 2);
  const [, opts] = server.of('startTranscode')[1];
  assert.equal(opts.audioStreamID, 23);
  assert.equal(opts.offsetMs, 8000);
});

test('choosing an image subtitle in direct play switches to HLS and burns it in', async () => {
  const pgs = stream(3, 31, 'pgs', { index: 3 });
  const item = makeItem({}, [...AUDIO_PAIR.slice(0, 2), pgs]);
  const { playback, player, server } = setup({ item });
  await playback.start({ ratingKey: '100' }, { offset: 0 });
  player.listener.onTime(3000);
  await playback.choose({ subtitle: pgs });
  assert.equal(playback.state.mode, 'hls');
  const [, opts] = server.of('startTranscode')[0];
  assert.equal(opts.subtitleStreamID, 31);
  assert.equal(opts.offsetMs, 3000);
  assert.deepEqual(server.of('selectStreams')[0][2], { audioStreamID: 21, subtitleStreamID: 31 });
});

test('an embedded text subtitle maps to the matching player text track; Off clears it', async () => {
  const subA = stream(3, 31, 'srt', { index: 3 });
  const subB = stream(3, 32, 'srt', { index: 4, selected: true });
  const item = makeItem({}, [...AUDIO_PAIR.slice(0, 2), subA, subB]);
  const { playback, player, events } = setup({ item, tracks: { audio: [300], text: [500, 501] } });
  await playback.start({ ratingKey: '100' }, { offset: 0 });
  assert.deepEqual(player.of('selectText'), [['selectText', 501]]);
  await playback.choose({ subtitle: null });
  assert.deepEqual(player.of('selectText').slice(-1), [['selectText', null]]);
  assert.equal(events.subtitle.slice(-1)[0], '');
});

test('backend subtitle text is cleaned and cleared after its duration', async () => {
  const { playback, player, clock, events } = setup();
  await playback.start({ ratingKey: '100' }, { offset: 0 });
  player.listener.onSubtitle('{\\an8}<i>Hello</i>\\Nthere', 2000);
  assert.deepEqual(events.subtitle.slice(-1), ['Hello\nthere']);
  clock.tick(2000);
  assert.deepEqual(events.subtitle.slice(-1), ['']);
});

test('a sidecar subtitle is fetched and drawn from the player time without a reopen', async () => {
  const side = stream(3, 41, 'srt', { key: '/library/streams/41', selected: true });
  const item = makeItem({}, [...AUDIO_PAIR.slice(0, 2), side]);
  const { playback, player, server, clock, events } = setup({ item });
  await playback.start({ ratingKey: '100' }, { offset: 0 });
  assert.deepEqual(server.of('sidecarText'), [['sidecarText', '/library/streams/41']]);
  await new Promise(r => setImmediate(r));
  player.clock = 1500;
  clock.tick(120);
  assert.equal(events.subtitle.slice(-1)[0], 'Hello');
  player.clock = 5000;
  clock.tick(120);
  assert.equal(events.subtitle.slice(-1)[0], '');
});

test('HLS: turning a sidecar subtitle off clears the cue on screen', async () => {
  const side = stream(3, 41, 'srt', { key: '/library/streams/41', selected: true });
  const item = makeItem({}, [stream(1, 11, 'h264'), stream(2, 21, 'dts', { selected: true }), side]);
  const { playback, player, clock, events } = setup({ item });
  await playback.start({ ratingKey: '100' }, { offset: 0 });
  await new Promise(r => setImmediate(r));
  player.clock = 1500;
  clock.tick(120);
  assert.equal(events.subtitle.slice(-1)[0], 'Hello');
  await playback.choose({ subtitle: null });
  assert.equal(events.subtitle.slice(-1)[0], '');
});

test('a sidecar cue redraws after Off and the same track is chosen again', async () => {
  const side = stream(3, 41, 'srt', { key: '/library/streams/41', selected: true });
  const item = makeItem({}, [...AUDIO_PAIR.slice(0, 2), side]);
  const { playback, player, clock, events } = setup({ item });
  await playback.start({ ratingKey: '100' }, { offset: 0 });
  await new Promise(r => setImmediate(r));
  player.clock = 1500;
  clock.tick(120);
  assert.equal(events.subtitle.slice(-1)[0], 'Hello');
  await playback.choose({ subtitle: null });
  assert.equal(events.subtitle.slice(-1)[0], '');
  await playback.choose({ subtitle: side });
  await new Promise(r => setImmediate(r));
  clock.tick(120);
  assert.equal(events.subtitle.slice(-1)[0], 'Hello');
});

test('choose does nothing when the item has no playable part', async () => {
  const item = makeItem();
  item.Media[0].Part = [];
  const { playback, server, events } = setup({ item });
  await playback.start({ ratingKey: '100' }, { offset: 0 });
  assert.deepEqual(events.errors, ['No playable media']);
  await playback.choose({ subtitle: null });
  assert.deepEqual(server.of('selectStreams'), []);
});

test('a failed HLS seek retries once before reporting an error', async () => {
  const item = makeItem({}, [stream(1, 11, 'h264'), stream(2, 22, 'dts', { selected: true })]);
  const { playback, player, events } = setup({ item });
  await playback.start({ ratingKey: '100' }, { offset: 0 });
  player.failNextPrepare = 'transient';
  await playback.seek(50000);
  assert.deepEqual(events.errors, []);
  assert.equal(player.of('open').length, 3);
  assert.equal(playback.state.started, true);
});

test('duration falls back to the item passed to start when metadata has none', async () => {
  const item = makeItem({ duration: undefined });
  const { playback } = setup({ item });
  await playback.start({ ratingKey: '100', duration: 123000 }, { offset: 0 });
  assert.equal(playback.state.duration, 123000);
});

test('destroy stops the sidecar subtitle timer', async () => {
  const side = stream(3, 41, 'srt', { key: '/library/streams/41', selected: true });
  const item = makeItem({}, [...AUDIO_PAIR.slice(0, 2), side]);
  const { playback, player, clock, events } = setup({ item });
  await playback.start({ ratingKey: '100' }, { offset: 0 });
  await new Promise(r => setImmediate(r));
  playback.destroy();
  player.clock = 1500;
  clock.tick(240);
  assert.equal(events.subtitle.includes('Hello'), false);
});

test('choose remaps a sidecar subtitle in HLS without a reopen', async () => {
  const side = stream(3, 41, 'srt', { key: '/library/streams/41' });
  const item = makeItem({}, [stream(1, 11, 'h264'), stream(2, 21, 'dts', { selected: true }), side]);
  const server = fakeServer(item, { sidecarText: async () => '1\n00:01:01,000 --> 00:01:02,000\nHello\n' });
  const { playback, player, clock, events } = setup({ item, server });
  await playback.start({ ratingKey: '100' }, { offset: 60000 });
  assert.equal(playback.state.mode, 'hls');
  await playback.choose({ subtitle: side });
  assert.equal(player.of('open').length, 1);
  assert.equal(server.of('startTranscode').length, 1);
  await new Promise(r => setImmediate(r));
  // HLS player time is relative to the offset: 60000 + 1500 falls inside the cue.
  player.clock = 1500;
  clock.tick(120);
  assert.equal(events.subtitle.slice(-1)[0], 'Hello');
});

test('onLoaded gets the state before the player opens; a null offset resumes at viewOffset', async () => {
  const item = makeItem({ viewOffset: 70000 });
  const { playback, player, events } = setup({ item });
  let openedBefore = null;
  const loaded = events.loaded;
  events.loaded = {
    push: s => {
      openedBefore = player.of('open').length;
      loaded.push(s);
    },
  };
  await playback.start({ ratingKey: '100' }, { offset: null });
  assert.equal(openedBefore, 0);
  assert.equal(loaded.length, 1);
  assert.equal(loaded[0], playback.state);
  assert.deepEqual(player.of('seek'), [['seek', 70000]]);
});

test('stream end reports stopped, closes the player and calls onEnded; destroy adds nothing', async () => {
  const { playback, player, server, events } = setup();
  await playback.start({ ratingKey: '100' }, { offset: 0 });
  player.listener.onEnd();
  assert.equal(events.ended, 1);
  assert.equal(player.of('close').length, 1);
  const stopped = () => server.of('timeline').filter(c => c[1].state === 'stopped');
  assert.equal(stopped().length, 1);
  assert.equal(stopped()[0][1].time, 600000);
  playback.destroy();
  assert.equal(stopped().length, 1);
});

test('suspend pauses and suspends the backend; resume restores it', async () => {
  const { playback, player, events } = setup();
  await playback.start({ ratingKey: '100' }, { offset: 0 });
  playback.suspend();
  assert.equal(playback.state.paused, true);
  assert.equal(player.of('suspend').length, 1);
  playback.resume();
  assert.equal(player.of('restore').length, 1);
  assert.equal(playback.state.paused, true);
  assert.deepEqual(events.pause, [true]);
});

test('a backend error after destroy is ignored', async () => {
  const { playback, player, server, events } = setup();
  await playback.start({ ratingKey: '100' }, { offset: 0 });
  playback.destroy();
  player.listener.onError('late');
  await new Promise(r => setImmediate(r));
  assert.deepEqual(events.errors, []);
  assert.deepEqual(server.of('startTranscode'), []);
});

test('a direct open that throws also falls back to HLS', async () => {
  const { playback, player, server, events } = setup();
  player.failNextPrepare = 'prepare failed';
  await playback.start({ ratingKey: '100' }, { offset: 12000 });
  assert.equal(playback.state.mode, 'hls');
  assert.equal(server.of('startTranscode')[0][1].offsetMs, 12000);
  assert.deepEqual(events.errors, []);
  assert.equal(playback.state.started, true);
});

test('HLS: choosing an external subtitle while one is burned in reopens without the burned subtitle', async () => {
  const pgs = stream(3, 31, 'pgs', { index: 3, selected: true });
  const side = stream(3, 41, 'srt', { key: '/library/streams/41' });
  const item = makeItem({}, [stream(1, 11, 'h264'), stream(2, 21, 'dts', { selected: true }), pgs, side]);
  const { playback, player, server } = setup({ item });
  await playback.start({ ratingKey: '100' }, { offset: 0 });
  assert.equal(server.of('startTranscode')[0][1].subtitleStreamID, 31);
  player.listener.onTime(5000);
  await playback.choose({ subtitle: side });
  assert.equal(server.of('startTranscode').length, 2);
  const [, opts] = server.of('startTranscode')[1];
  assert.equal(opts.subtitleStreamID, undefined);
  assert.equal(opts.offsetMs, 5000);
});

test('HLS: choosing one external subtitle after another does not reopen', async () => {
  const a = stream(3, 41, 'srt', { key: '/library/streams/41' });
  const b = stream(3, 42, 'srt', { key: '/library/streams/42' });
  const item = makeItem({}, [stream(1, 11, 'h264'), stream(2, 21, 'dts', { selected: true }), a, b]);
  const { playback, server } = setup({ item });
  await playback.start({ ratingKey: '100' }, { offset: 0 });
  await playback.choose({ subtitle: a });
  await playback.choose({ subtitle: b });
  assert.equal(server.of('startTranscode').length, 1);
});
