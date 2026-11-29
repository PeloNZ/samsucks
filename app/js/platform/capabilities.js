// What a Samsung TV decodes natively through AVPlay, keyed by Tizen platform version.
// Source: research/tizen4-codecs (docs, mostly not checked on a TV). A wrong entry is
// caught at runtime by the single HLS fallback in the playback session.

/**
 * @typedef {object} Capabilities
 * @property {string} version  The table row used, for example '4.0'.
 * @property {Record<string, number>} containers  Containers AVPlay opens directly.
 * @property {Record<string, number | '4k'>} video  Video codecs; '4k' means 4K files only.
 * @property {Record<string, number>} hevcContainers  Containers that carry HEVC.
 * @property {Record<string, number>} audio  Audio codecs inside a video file.
 * @property {Record<string, number>} audioOnly  Plex `audioCodec` values of music files AVPlay plays directly (checked on Tizen 4.0 only).
 */

const CONTAINERS = { mp4: 1, m4v: 1, mov: 1, mkv: 1, webm: 1, ts: 1, mpegts: 1, avi: 1 };
const HEVC_CONTAINERS = { mkv: 1, mp4: 1, ts: 1 };
// No DTS on any year (Plex converts the audio to AC3 through HLS).
const AUDIO = { aac: 1, ac3: 1, eac3: 1, mp3: 1, mp2: 1, flac: 1, opus: 1, vorbis: 1, pcm: 1 };
// Music codecs heard on the NU7090 (project/music/tv-spike.md); Plex names WAV and AIFF `pcm`.
// OGG, Vorbis, Opus and WMA are untested, so they are not listed.
const AUDIO_ONLY = { mp3: 1, aac: 1, flac: 1, alac: 1, mp2: 1, pcm: 1, ape: 1 };
// Music codecs a desktop browser's <audio> plays. WAV is `pcm` in a `wav` container; AIFF, ALAC, APE and MP2 are not played.
const BROWSER_AUDIO_ONLY = { mp3: 1, aac: 1, flac: 1, opus: 1, vorbis: 1 };
const BASE_VIDEO = { h264: 1, hevc: 1, mpeg4: 1, mpeg2video: 1, vc1: 1 };

/**
 * True when this device plays a music file directly; any other file plays through a server transcode.
 * @param {{ audioCodec?: string, container?: string } | undefined} media  The track's `Media[0]`.
 * @param {boolean} onTv  AVPlay on a Samsung TV; false for `<audio>` in a browser.
 */
export function musicDirectPlay(media, onTv) {
  const codec = (media && media.audioCodec) || '';
  if (onTv) return AUDIO_ONLY[codec] === 1;
  return BROWSER_AUDIO_ONLY[codec] === 1 || (codec === 'pcm' && media.container === 'wav');
}

/**
 * @param {string} version
 * @param {Capabilities['video']} video
 * @returns {Capabilities}
 */
function row(version, video) {
  return {
    version,
    containers: CONTAINERS,
    video: { ...BASE_VIDEO, ...video },
    hevcContainers: HEVC_CONTAINERS,
    audio: AUDIO,
    audioOnly: AUDIO_ONLY,
  };
}

// Ascending by version. VP9 is 4K only before 5.5; AV1 starts at 5.5.
const TABLE = [
  row('4.0', { vp9: '4k' }),
  row('5.0', { vp9: '4k' }),
  row('5.5', { vp9: 1, av1: 1 }),
  row('6.0', { vp9: 1, av1: 1 }),
  row('6.5', { vp9: 1, av1: 1 }),
];

/**
 * The highest row at or below `version`. Unknown, older or non-numeric gives the 4.0 row.
 * @param {string | null | undefined} version
 * @returns {Capabilities}
 */
export function capabilitiesFor(version) {
  const n = Number.parseFloat(String(version));
  let found = TABLE[0];
  if (Number.isNaN(n)) return found;
  for (const r of TABLE) if (Number.parseFloat(r.version) <= n) found = r;
  return found;
}

/**
 * Capabilities of this device. Reads the Tizen platform version; a browser or a failed read gives the 4.0 row.
 * @returns {Capabilities}
 */
export function deviceCapabilities() {
  let version = null;
  try {
    version = tizen.systeminfo.getCapability('http://tizen.org/feature/platform.version');
  } catch (e) {
    // No Tizen runtime, or the capability is missing.
  }
  return capabilitiesFor(version);
}
