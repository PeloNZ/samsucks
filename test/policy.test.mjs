import { test } from 'node:test';
import assert from 'node:assert/strict';
import { capabilitiesFor, deviceCapabilities, musicDirectPlay } from '../app/js/platform/capabilities.js';
import { decideMode } from '../app/js/playback/policy.js';

test('capabilitiesFor picks the row for an exact version', () => {
  assert.equal(capabilitiesFor('4.0').version, '4.0');
  assert.equal(capabilitiesFor('6.5').version, '6.5');
});

test('capabilitiesFor gives a newer version the highest row', () => {
  assert.equal(capabilitiesFor('7.0').version, '6.5');
});

test('capabilitiesFor gives an unknown version the 4.0 row', () => {
  assert.equal(capabilitiesFor(null).version, '4.0');
  assert.equal(capabilitiesFor(undefined).version, '4.0');
  assert.equal(capabilitiesFor('abc').version, '4.0');
});

test('capabilitiesFor picks the row at or below an in-between version', () => {
  assert.equal(capabilitiesFor('5.3').version, '5.0');
});

// The codecs heard on the NU7090 (project/music/tv-spike.md). Plex reports WAV and AIFF as pcm.
test('the 4.0 music direct-play list holds the codecs the TV spike heard', () => {
  assert.deepEqual(Object.keys(capabilitiesFor('4.0').audioOnly).sort(), ['aac', 'alac', 'ape', 'flac', 'mp2', 'mp3', 'pcm']);
});

test('deviceCapabilities gives a browser the 4.0 row', () => {
  assert.equal(deviceCapabilities().version, '4.0');
});

test('deviceCapabilities reads the Tizen platform version', () => {
  globalThis.tizen = {
    systeminfo: {
      getCapability(key) {
        assert.equal(key, 'http://tizen.org/feature/platform.version');
        return '5.5';
      },
    },
  };
  try {
    assert.equal(deviceCapabilities().version, '5.5');
  } finally {
    globalThis.tizen = undefined;
  }
});

// decideMode

const YEARS = ['4.0', '5.0', '5.5', '6.0', '6.5'];
const aac = { codec: 'aac' };

function mode(over = {}, args = {}) {
  const caps = capabilitiesFor(args.version || '6.5');
  const media = { container: 'mkv', videoCodec: 'h264', videoResolution: '1080', ...over };
  return decideMode({ media, audioStream: aac, subStream: null, caps, ...args.streams });
}

test('AV1 plays through HLS on a 2018 TV', () => {
  assert.equal(mode({ videoCodec: 'av1' }, { version: '4.0' }), 'hls');
  assert.equal(mode({ videoCodec: 'av1' }, { version: '5.0' }), 'hls');
});

test('AV1 plays direct from Tizen 5.5', () => {
  assert.equal(mode({ videoCodec: 'av1' }, { version: '5.5' }), 'direct');
});

test('DTS goes to HLS on every year', () => {
  for (const version of YEARS) {
    assert.equal(mode({}, { version, streams: { audioStream: { codec: 'dts' } } }), 'hls');
  }
});

test('HEVC in MKV plays direct on every year', () => {
  for (const version of YEARS) assert.equal(mode({ videoCodec: 'hevc' }, { version }), 'direct');
});

test('VP9 1080p goes to HLS on a 2018 TV and VP9 4K plays direct', () => {
  assert.equal(mode({ videoCodec: 'vp9' }, { version: '4.0' }), 'hls');
  assert.equal(mode({ videoCodec: 'vp9', videoResolution: '4k' }, { version: '4.0' }), 'direct');
});

test('an image subtitle goes to HLS', () => {
  assert.equal(mode({}, { streams: { subStream: { codec: 'pgs', index: 3 } } }), 'hls');
});

test('an embedded text subtitle plays direct', () => {
  assert.equal(mode({}, { streams: { subStream: { codec: 'srt', index: 3 } } }), 'direct');
});

test('a sidecar text subtitle plays direct', () => {
  assert.equal(mode({}, { streams: { subStream: { codec: 'srt', key: '/library/streams/9' } } }), 'direct');
});

test('a file with no audio stream plays direct', () => {
  assert.equal(mode({}, { streams: { audioStream: null } }), 'direct');
});

test('on the TV a music file plays directly when its codec is on the TV list, ALAC and APE included', () => {
  for (const codec of ['mp3', 'aac', 'flac', 'alac', 'mp2', 'pcm', 'ape'])
    assert.equal(musicDirectPlay({ audioCodec: codec }, true), true, codec);
  for (const codec of ['wma', 'opus', 'vorbis', undefined])
    assert.equal(musicDirectPlay({ audioCodec: codec }, true), false, String(codec));
});

test('in a browser, ALAC, APE, MP2 and AIFF go through a transcode; MP3, AAC, FLAC, Opus, Vorbis and WAV play directly', () => {
  for (const codec of ['mp3', 'aac', 'flac', 'opus', 'vorbis']) assert.equal(musicDirectPlay({ audioCodec: codec }, false), true, codec);
  assert.equal(musicDirectPlay({ audioCodec: 'pcm', container: 'wav' }, false), true);
  assert.equal(musicDirectPlay({ audioCodec: 'pcm', container: 'aiff' }, false), false);
  for (const codec of ['alac', 'ape', 'mp2', 'wma']) assert.equal(musicDirectPlay({ audioCodec: codec }, false), false, codec);
});
