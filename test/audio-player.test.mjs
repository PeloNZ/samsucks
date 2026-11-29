import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { createAudioPlayer } from '../app/js/platform/player.js';

// A fake Samsung AVPlay: records each call by name. prepareAsync waits until the test calls
// `prepared()` or `failed()`, as the real one answers later.
function fakeAvplay() {
  const fake = { calls: [], listener: null, prepares: [], now: 0, timeThrows: false };
  const record = name => () => {
    fake.calls.push(name);
  };
  fake.av = {
    open: url => fake.calls.push('open ' + url),
    setListener: l => {
      fake.calls.push('setListener');
      fake.listener = l;
    },
    prepareAsync: (ok, fail) => {
      fake.calls.push('prepareAsync');
      fake.prepares.push({ ok, fail });
    },
    play: record('play'),
    pause: record('pause'),
    stop: record('stop'),
    close: record('close'),
    seekTo: ms => fake.calls.push('seekTo ' + ms),
    getCurrentTime: () => {
      if (fake.timeThrows) throw { name: 'InvalidStateError' };
      return fake.now;
    },
    setDisplayRect: record('setDisplayRect'),
    setDisplayMethod: record('setDisplayMethod'),
  };
  fake.prepared = () => fake.prepares.shift().ok();
  fake.failed = name => fake.prepares.shift().fail({ name });
  globalThis.webapis = { avplay: fake.av };
  return fake;
}

function listener() {
  const heard = { ends: 0, errors: [] };
  heard.onEnd = () => heard.ends++;
  heard.onError = message => heard.errors.push(message);
  return heard;
}

// A fake <audio> for the browser backend.
function fakeAudioElement() {
  const el = { attrs: {}, currentTime: 0, plays: 0, pauses: 0, loads: 0, readyState: 0, handlers: {}, playResult: () => Promise.resolve() };
  el.addEventListener = (type, fn) => {
    el.handlers[type] = fn;
  };
  el.fire = type => el.handlers[type]();
  el.getAttribute = k => (k in el.attrs ? el.attrs[k] : null);
  el.removeAttribute = k => delete el.attrs[k];
  el.load = () => {
    el.loads++;
  };
  el.pause = () => {
    el.pauses++;
  };
  el.play = () => {
    el.plays++;
    return el.playResult();
  };
  Object.defineProperty(el, 'src', {
    set: v => {
      el.attrs.src = v;
    },
    get: () => el.attrs.src || '',
  });
  globalThis.document = { createElement: () => el };
  return el;
}

afterEach(() => {
  globalThis.webapis = undefined;
  globalThis.document = undefined;
});

test('in a browser, restart plays the track from 0', () => {
  const el = fakeAudioElement();
  const player = createAudioPlayer(listener());
  player.open('http://pms/a.mp3');
  el.currentTime = 42;

  player.restart();
  assert.equal(el.currentTime, 0);
  assert.equal(el.plays, 2);
});

test('in a browser, a track that fails to load is loaded again once before onError', () => {
  const el = fakeAudioElement();
  const heard = listener();
  const player = createAudioPlayer(heard);
  player.open('http://pms/a.mp3');

  el.fire('error');
  assert.equal(el.attrs.src, 'http://pms/a.mp3');
  assert.equal(el.loads, 1);
  assert.equal(el.plays, 2);
  assert.deepEqual(heard.errors, []);

  el.fire('error');
  assert.equal(el.plays, 2);
  assert.deepEqual(heard.errors, ['audio error undefined']);
});

test('in a browser, each open has its own load retry', () => {
  const el = fakeAudioElement();
  const heard = listener();
  const player = createAudioPlayer(heard);
  player.open('http://pms/a.mp3');
  el.fire('error');
  player.open('http://pms/b.mp3');

  el.fire('error');
  assert.equal(el.plays, 4); // two opens, two retries
  assert.deepEqual(heard.errors, []);
});

test('in a browser, an error after the track began loading is not retried', () => {
  const el = fakeAudioElement();
  const heard = listener();
  const player = createAudioPlayer(heard);
  player.open('http://pms/a.mp3');
  el.readyState = 4;

  el.fire('error');
  assert.equal(el.plays, 1);
  assert.deepEqual(heard.errors, ['audio error undefined']);
});

test('in a browser, a play() that rejects with NotSupportedError is not reported again', async () => {
  const el = fakeAudioElement();
  const heard = listener();
  el.playResult = () => Promise.reject({ name: 'NotSupportedError' });
  const player = createAudioPlayer(heard);
  player.open('http://pms/a.mp3');
  el.readyState = 4;
  el.fire('error'); // the error event reports the failure
  player.stop();
  await new Promise(resolve => setImmediate(resolve));

  assert.deepEqual(heard.errors, ['audio error undefined']);
});

test('in a browser, a play() that rejects for another reason is reported', async () => {
  const el = fakeAudioElement();
  const heard = listener();
  el.playResult = () => Promise.reject({ name: 'NotAllowedError' });
  const player = createAudioPlayer(heard);
  player.open('http://pms/a.mp3');
  await new Promise(resolve => setImmediate(resolve));

  assert.deepEqual(heard.errors, ['audio play NotAllowedError']);
});

test('in a browser, restart after a stop does nothing', () => {
  const el = fakeAudioElement();
  const player = createAudioPlayer(listener());
  player.open('http://pms/a.mp3');
  player.stop();

  player.restart();
  assert.equal(el.plays, 1);
});

test('on the TV, open opens the URL in AVPlay, prepares it and plays it, with no display rect', () => {
  const fake = fakeAvplay();
  const player = createAudioPlayer(listener());

  player.open('http://pms/a.flac');
  assert.deepEqual(fake.calls, ['open http://pms/a.flac', 'setListener', 'prepareAsync']);

  fake.prepared();
  assert.deepEqual(fake.calls, ['open http://pms/a.flac', 'setListener', 'prepareAsync', 'play']);
});

test('stop stops and closes AVPlay', () => {
  const fake = fakeAvplay();
  const player = createAudioPlayer(listener());
  player.open('http://pms/a.flac');
  fake.prepared();
  fake.calls.length = 0;

  player.stop();
  assert.deepEqual(fake.calls, ['stop', 'close']);
});

test('opening the next track stops and closes the current one first', () => {
  const fake = fakeAvplay();
  const player = createAudioPlayer(listener());
  player.open('http://pms/a.mp3');
  fake.prepared();
  fake.calls.length = 0;

  player.open('http://pms/b.m4a');
  fake.prepared();
  assert.deepEqual(fake.calls, ['stop', 'close', 'open http://pms/b.m4a', 'setListener', 'prepareAsync', 'play']);
});

test('a prepare that answers after a stop does not play', () => {
  const fake = fakeAvplay();
  const player = createAudioPlayer(listener());
  player.open('http://pms/a.flac');
  player.stop();
  fake.calls.length = 0;

  fake.prepared();
  assert.deepEqual(fake.calls, []);
});

test('a prepare for the previous track that answers after the next open does not play twice', () => {
  const fake = fakeAvplay();
  const player = createAudioPlayer(listener());
  player.open('http://pms/a.flac');
  player.open('http://pms/b.flac');
  fake.calls.length = 0;

  fake.prepared(); // a
  assert.deepEqual(fake.calls, []);
  fake.prepared(); // b
  assert.deepEqual(fake.calls, ['play']);
});

// The TV still reports PLAYING after the end; only the event says the track ended (tv-spike.md).
test('the end of the stream calls onEnd', () => {
  const fake = fakeAvplay();
  const heard = listener();
  createAudioPlayer(heard).open('http://pms/a.flac');
  fake.prepared();

  fake.listener.onstreamcompleted();
  assert.equal(heard.ends, 1);
});

test('a failed prepare calls onError with the error name and does not play', () => {
  const fake = fakeAvplay();
  const heard = listener();
  createAudioPlayer(heard).open('http://pms/a.ogg');
  fake.calls.length = 0;

  fake.failed('PLAYER_ERROR_NOT_SUPPORTED_FORMAT');
  assert.deepEqual(heard.errors, ['avplay prepare PLAYER_ERROR_NOT_SUPPORTED_FORMAT']);
  assert.deepEqual(fake.calls, []);
});

test('an AVPlay error event calls onError', () => {
  const fake = fakeAvplay();
  const heard = listener();
  createAudioPlayer(heard).open('http://pms/a.flac');
  fake.prepared();

  fake.listener.onerror('PLAYER_ERROR_CONNECTION_FAILED');
  assert.deepEqual(heard.errors, ['avplay PLAYER_ERROR_CONNECTION_FAILED']);
});

test('an open that throws calls onError and does not prepare', () => {
  const fake = fakeAvplay();
  fake.av.open = () => {
    throw { name: 'InvalidStateError' };
  };
  const heard = listener();
  const player = createAudioPlayer(heard);

  player.open('http://pms/a.flac');
  assert.deepEqual(heard.errors, ['avplay open InvalidStateError']);
  assert.deepEqual(fake.calls, []);
});

// seekTo(0) lands at 287 ms on FLAC and 650 ms on ALAC (tv-spike.md), so a restart reopens the track.
test('restart reopens the current track and does not seek', () => {
  const fake = fakeAvplay();
  const player = createAudioPlayer(listener());
  player.open('http://pms/a.m4a');
  fake.prepared();
  fake.calls.length = 0;

  player.restart();
  fake.prepared();
  assert.deepEqual(fake.calls, ['stop', 'close', 'open http://pms/a.m4a', 'setListener', 'prepareAsync', 'play']);
});

test('restart after a stop does nothing', () => {
  const fake = fakeAvplay();
  const player = createAudioPlayer(listener());
  player.open('http://pms/a.m4a');
  player.stop();
  fake.calls.length = 0;

  player.restart();
  assert.deepEqual(fake.calls, []);
});

// Spec Q11: music leaves the screen saver on, as a still now-playing screen can burn in.
test('music on the TV does not call the screen-saver API', () => {
  const fake = fakeAvplay();
  const saver = [];
  globalThis.webapis.appcommon = {
    AppCommonScreenSaverState: { SCREEN_SAVER_ON: 1, SCREEN_SAVER_OFF: 0 },
    setScreenSaver: state => saver.push(state),
  };
  const player = createAudioPlayer(listener());

  player.open('http://pms/a.flac');
  fake.prepared();
  player.restart();
  fake.prepared();
  fake.listener.onstreamcompleted();
  player.stop();
  assert.deepEqual(saver, []);
});

// Samsung FAQ Q4: an app does not pause or play AVPlay on hide and show. The music session stops on hide.
test('the TV music player does not listen for visibilitychange', () => {
  const fake = fakeAvplay();
  const listened = [];
  globalThis.document = { addEventListener: type => listened.push(type), hidden: false };
  const player = createAudioPlayer(listener());

  player.open('http://pms/a.flac');
  fake.prepared();
  player.stop();
  assert.deepEqual(listened, []);
});

// AVPlay is one object: a video opened after music stopped owns it now (tv-spike.md).
test('a second stop leaves AVPlay alone', () => {
  const fake = fakeAvplay();
  const player = createAudioPlayer(listener());
  player.open('http://pms/a.flac');
  player.stop();
  fake.calls.length = 0;

  player.stop();
  assert.deepEqual(fake.calls, []);
});

test('on the TV, pause pauses AVPlay and resume plays it again', () => {
  const fake = fakeAvplay();
  const player = createAudioPlayer(listener());
  player.open('http://pms/a.flac');
  fake.prepared();
  fake.calls.length = 0;

  player.pause();
  player.resume();
  assert.deepEqual(fake.calls, ['pause', 'play']);
});

test('on the TV, a pause before the prepare answers keeps the track paused and a resume plays it', () => {
  const fake = fakeAvplay();
  const player = createAudioPlayer(listener());
  player.open('http://pms/a.flac');
  fake.calls.length = 0;

  player.pause();
  fake.prepared();
  assert.deepEqual(fake.calls, []);
  player.resume();
  assert.deepEqual(fake.calls, ['play']);
});

test('on the TV, a new open plays even after a pause of the track before it', () => {
  const fake = fakeAvplay();
  const player = createAudioPlayer(listener());
  player.open('http://pms/a.flac');
  fake.prepared();
  player.pause();
  player.open('http://pms/b.flac');
  fake.calls.length = 0;

  fake.prepared();
  assert.deepEqual(fake.calls, ['play']);
});

test('on the TV, pause, resume and seek after a stop do nothing', () => {
  const fake = fakeAvplay();
  const player = createAudioPlayer(listener());
  player.open('http://pms/a.flac');
  fake.prepared();
  player.stop();
  fake.calls.length = 0;

  player.pause();
  player.resume();
  player.seek(5000);
  assert.deepEqual(fake.calls, []);
  assert.equal(player.time(), 0);
});

test('on the TV, seek calls seekTo with whole milliseconds once the track is prepared', () => {
  const fake = fakeAvplay();
  const player = createAudioPlayer(listener());
  player.open('http://pms/a.flac');
  fake.calls.length = 0;
  player.seek(5000);
  assert.deepEqual(fake.calls, []);

  fake.prepared();
  fake.calls.length = 0;
  player.seek(61234.7);
  assert.deepEqual(fake.calls, ['seekTo 61234']);
});

test('on the TV, time is the AVPlay position in ms, and 0 before the prepare and when AVPlay throws', () => {
  const fake = fakeAvplay();
  const player = createAudioPlayer(listener());
  fake.now = 999;
  player.open('http://pms/a.flac');
  assert.equal(player.time(), 0);

  fake.prepared();
  fake.now = 72000;
  assert.equal(player.time(), 72000);
  fake.timeThrows = true;
  assert.equal(player.time(), 0);
});

test('in a browser, pause pauses the element and resume plays it', () => {
  const el = fakeAudioElement();
  const player = createAudioPlayer(listener());
  player.open('http://pms/a.mp3');
  player.pause();
  assert.equal(el.pauses, 1);
  player.resume();
  assert.equal(el.plays, 2);
});

test('in a browser, seek sets the position and time reads it, both in ms', () => {
  const el = fakeAudioElement();
  const player = createAudioPlayer(listener());
  player.open('http://pms/a.mp3');
  player.seek(90500);
  assert.equal(el.currentTime, 90.5);
  assert.equal(player.time(), 90500);
});

test('an AVPlay error or end event from an earlier open is ignored', () => {
  const fake = fakeAvplay();
  const heard = listener();
  const player = createAudioPlayer(heard);
  player.open('http://pms/a.flac');
  const old = fake.listener;
  player.open('http://pms/b.flac');
  old.onerror('PLAYER_ERROR_INVALID_STATE');
  old.onstreamcompleted();
  player.stop();
  fake.listener.onerror('PLAYER_ERROR_INVALID_STATE'); // after a stop, too
  assert.deepEqual(heard.errors, []);
  assert.equal(heard.ends, 0);
});
