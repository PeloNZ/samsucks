// Playback session: chooses direct play or HLS, opens the backend, seeks, maps
// tracks, reports the timeline and finds the next episode. No DOM, router or screen.
import { decideMode, streamsOf, isEmbeddedText, isSidecarText } from './policy.js';
import { parseSubtitles, CueTrack } from '../player/subtitles.js';
import { log, warn, error } from '../util/log.js';

function cleanSubtitle(text) {
  return String(text || '')
    .replace(/\{\\[^}]*\}/g, '') // ASS override tags
    .replace(/<[^>]+>/g, '') // <i>, <font> ...
    .replace(/\\N/g, '\n');
}

/**
 * @typedef {object} PlaybackState
 * @property {any} item
 * @property {number} position   ms, base-adjusted
 * @property {number} duration   ms
 * @property {boolean} paused
 * @property {boolean} started
 * @property {'direct'|'hls'} mode
 * @property {any} audioStream
 * @property {any} subStream
 * @property {any[]} audioStreams
 * @property {any[]} subtitleStreams
 */

/**
 * @typedef {object} PlaybackListener
 * @property {(s: PlaybackState) => void} onLoaded  After metadata, before open.
 * @property {(position: number) => void} onTime
 * @property {(on: boolean) => void} onBuffering  Also covers the open and seek spinner.
 * @property {(paused: boolean) => void} onPause
 * @property {(text: string) => void} onSubtitle  Already cleaned.
 * @property {() => void} onEnded
 * @property {(message: string) => void} onError  Only after the HLS fallback also failed.
 */

/**
 * @typedef {object} PlaybackTimers
 * @property {() => number} now
 * @property {(fn: () => void, ms: number) => any} setTimeout
 * @property {(id: any) => void} clearTimeout
 * @property {(fn: () => void, ms: number) => any} setInterval
 * @property {(id: any) => void} clearInterval
 */

/**
 * @typedef {object} PlaybackDeps
 * @property {any} server  Plex server: metadata, url, startTranscode, sidecarText, timeline, selectStreams, stopTranscode, children.
 * @property {(listener: any) => any} createPlayer  Backend factory (platform/player.js interface).
 * @property {import('../platform/capabilities.js').Capabilities} caps
 * @property {PlaybackTimers} timers
 * @property {string} id  Play session id.
 * @property {() => boolean} muteTimeline  Dev hook; false in release.
 * @property {() => boolean} [supports4K]  True on a 4K panel; opens AVPlay in 4K mode.
 */

const TIMELINE_MS = 10000;

/**
 * @param {PlaybackDeps} deps
 * @param {PlaybackListener} listener
 */
export function createPlayback(deps, listener) {
  const { server, caps, timers } = deps;

  /** @type {PlaybackState} */
  const state = {
    item: null,
    position: 0,
    duration: 0,
    paused: false,
    started: false,
    mode: 'direct',
    audioStream: null,
    subStream: null,
    audioStreams: [],
    subtitleStreams: [],
  };

  let media = null;
  let part = null;
  let base = 0;

  let triedFallback = false;
  let timelineTimer = 0;
  let alive = true;
  let playedOnce = false;
  let stoppedSent = false;
  let subTimer = 0;
  let cueTrack = null;
  let cueFor = null;
  let cueTimer = 0;
  let lastCue = '';

  const player = deps.createPlayer({
    onTime(ms) {
      if (!state.started) return;
      state.position = base + ms;
      listener.onTime(state.position);
    },
    onBuffering(on) {
      listener.onBuffering(on);
    },
    onEnd() {
      state.position = state.duration;
      report('stopped');
      timers.clearInterval(timelineTimer);
      player.close();
      listener.onEnded();
    },
    onError(msg) {
      fail(msg);
    },
    onSubtitle(text, ms) {
      timers.clearTimeout(subTimer);
      showSubtitle(cleanSubtitle(text));
      if (ms > 0) subTimer = timers.setTimeout(() => showSubtitle(''), ms);
    },
  });

  async function fail(msg) {
    if (!alive) return;
    if (state.mode === 'direct' && !triedFallback && part) {
      // The file looked direct-playable but the TV choked: let Plex convert it.
      warn('direct play failed (' + msg + '), falling back to HLS');
      triedFallback = true;
      state.mode = 'hls';
      await run(state.position);
      return;
    }
    error('playback failed', msg);
    listener.onBuffering(false);
    listener.onError(msg);
  }

  async function run(atMs) {
    try {
      await open(atMs);
    } catch (e) {
      await fail(e.message || String(e));
    }
  }

  async function open(atMs) {
    const t0 = timers.now();
    state.started = false;
    listener.onBuffering(true);
    let url;
    if (state.mode === 'direct') {
      base = 0;
      url = server.url(part.key);
    } else {
      base = atMs;
      // Burn in only what the app cannot draw itself (image subs, embedded text).
      const burn = state.subStream && !isSidecarText(state.subStream);
      url = await server.startTranscode(state.item, {
        session: deps.id,
        offsetMs: atMs,
        audioStreamID: state.audioStream && state.audioStream.id,
        subtitleStreamID: burn ? state.subStream.id : undefined,
      });
    }
    if (!alive) return;
    log(
      'play',
      state.mode,
      state.item.title,
      media.container + '/' + media.videoCodec + '/' + (state.audioStream && state.audioStream.codec),
      'at',
      Math.floor(atMs / 1000) + 's',
    );
    player.open(url, { uhd: media.videoResolution === '4k' && !!deps.supports4K && deps.supports4K() });
    await player.prepare();
    if (!alive) return;
    if (state.mode === 'direct') {
      applyTracks();
      if (atMs > 0) await player.seek(atMs);
    }
    if (!alive) return;
    syncSidecar();
    player.play();
    setPaused(false);
    state.started = true;
    playedOnce = true;
    state.position = atMs;
    listener.onBuffering(false);
    log('playing after ' + (timers.now() - t0) + 'ms (' + state.mode + ')');
    report('playing');
    timers.clearInterval(timelineTimer);
    timelineTimer = timers.setInterval(() => report(state.paused ? 'paused' : 'playing'), TIMELINE_MS);
  }

  // Map Plex's chosen streams onto the backend's track list (same file order).
  function applyTracks() {
    const t = player.tracks();
    if (state.audioStream && t.audio.length > 1) {
      const pos = state.audioStreams.indexOf(state.audioStream);
      if (pos >= 0 && t.audio[pos] != null) player.selectAudio(t.audio[pos]);
    }
    if (isEmbeddedText(state.subStream)) {
      const pos = state.subtitleStreams.filter(isEmbeddedText).indexOf(state.subStream);
      if (pos >= 0 && t.text[pos] != null) player.selectText(t.text[pos]);
    } else {
      player.selectText(null);
      showSubtitle('');
    }
  }

  // All subtitle output goes through here so lastCue always matches the screen.
  function showSubtitle(text) {
    lastCue = text;
    listener.onSubtitle(text);
  }

  // Start or stop drawing an external subtitle file for the current selection.
  function syncSidecar() {
    const stream = state.subStream;
    if (!isSidecarText(stream)) {
      cueTrack = null;
      cueFor = null;
      timers.clearInterval(cueTimer);
      if (!isEmbeddedText(stream)) showSubtitle('');
      return;
    }
    if (cueFor === stream) return;
    cueFor = stream;
    cueTrack = null;
    server
      .sidecarText(stream.key)
      .then(text => {
        if (cueFor !== stream || !alive) return;
        cueTrack = new CueTrack(parseSubtitles(text, stream.codec));
        log('subtitles loaded', stream.displayTitle, cueTrack.cues.length + ' cues');
      })
      .catch(e => warn('subtitle fetch failed', e.message));
    timers.clearInterval(cueTimer);
    cueTimer = timers.setInterval(() => {
      if (!cueTrack || !state.started) return;
      const text = cueTrack.at(base + player.time());
      if (text === lastCue) return;
      showSubtitle(text);
    }, 120);
  }

  function setPaused(paused) {
    if (state.paused === paused) return;
    state.paused = paused;
    listener.onPause(paused);
    report(paused ? 'paused' : 'playing');
  }

  function report(timelineState) {
    if (!state.item.ratingKey || deps.muteTimeline()) return;
    if (timelineState === 'stopped') stoppedSent = true;
    server.timeline({
      ratingKey: state.item.ratingKey,
      key: '/library/metadata/' + state.item.ratingKey,
      state: timelineState,
      time: Math.floor(state.position),
      duration: Math.floor(state.duration),
      'X-Plex-Session-Identifier': deps.id,
    });
  }

  return {
    /**
     * @param {any} item
     * @param {{ offset: number }} options
     */
    async start(item, { offset }) {
      try {
        const full = await server.metadata(item.ratingKey);
        if (!alive) return;
        state.item = full;
        state.duration = full.duration || item.duration || 0;
        media = (full.Media || [])[0];
        part = media && media.Part && media.Part[0];
        if (!part) throw new Error('No playable media');
        state.audioStreams = streamsOf(part, 2);
        state.subtitleStreams = streamsOf(part, 3);
        state.audioStream = state.audioStreams.find(s => s.selected) || state.audioStreams[0] || null;
        state.subStream = state.subtitleStreams.find(s => s.selected) || null;
        state.mode = decideMode({ media, audioStream: state.audioStream, subStream: state.subStream, caps });
        if (offset == null) offset = full.viewOffset || 0;
        state.position = offset;
        listener.onLoaded(state);
      } catch (e) {
        await fail(e.message || String(e));
        return;
      }
      await run(offset);
    },
    /** @returns {boolean} the new paused value */
    togglePause() {
      if (!state.started) return state.paused;
      if (state.paused) player.play();
      else player.pause();
      setPaused(!state.paused);
      return state.paused;
    },

    /**
     * Direct: player.seek. HLS: reopen at ms. Resumes if paused.
     * @param {number} ms
     */
    async seek(ms) {
      state.position = ms;
      try {
        if (state.mode !== 'direct') {
          await open(ms);
          return;
        }
        listener.onBuffering(true);
        await player.seek(ms);
        listener.onBuffering(false);
        if (state.paused) {
          player.play();
          setPaused(false);
        }
      } catch (e) {
        warn('seek failed, reopening', e.message);
        await run(ms);
      }
    },
    /**
     * Persist the selection to Plex; remap in direct play, reopen when HLS needs it.
     * An omitted key leaves that stream as it is; `subtitle: null` turns subtitles off.
     * @param {{ audio?: any, subtitle?: any }} choice
     */
    async choose({ audio, subtitle }) {
      if (!part) return;
      if (audio !== undefined) state.audioStream = audio;
      if (subtitle !== undefined) state.subStream = subtitle;
      server.selectStreams(part.id, {
        audioStreamID: state.audioStream ? state.audioStream.id : undefined,
        subtitleStreamID: state.subStream ? state.subStream.id : 0,
      });
      const wanted = decideMode({ media, audioStream: state.audioStream, subStream: state.subStream, caps });
      if (wanted === 'direct' && state.mode === 'direct') {
        applyTracks();
        syncSidecar();
        return;
      }
      if (wanted === 'hls' && state.mode === 'hls' && audio === undefined && isSidecarText(state.subStream)) {
        syncSidecar();
        return;
      }
      state.mode = wanted;
      triedFallback = false;
      await run(state.position);
    },

    /**
     * Next episode in the season, else the first of the next season, else null.
     * @returns {Promise<any>}
     */
    async next() {
      const item = state.item;
      const eps = await server.children(item.parentRatingKey);
      const i = eps.findIndex(e => e.ratingKey === item.ratingKey);
      if (i >= 0 && i < eps.length - 1) return eps[i + 1];
      const seasons = (await server.children(item.grandparentRatingKey)).filter(s => s.type === 'season');
      const si = seasons.findIndex(s => s.ratingKey === item.parentRatingKey);
      if (si >= 0 && si < seasons.length - 1) return (await server.children(seasons[si + 1].ratingKey))[0] || null;
      return null;
    },

    /** Pause and release the backend while the app is hidden. */
    suspend() {
      if (state.started && !state.paused) {
        player.pause();
        setPaused(true);
      }
      player.suspend();
    },

    resume() {
      player.restore();
    },

    /** The stop call: reports stopped once, stops the transcode in HLS, destroys the backend. */
    destroy() {
      if (!alive) return;
      alive = false;
      if (playedOnce && !stoppedSent) report('stopped');
      timers.clearInterval(timelineTimer);
      timers.clearInterval(cueTimer);
      timers.clearTimeout(subTimer);
      player.destroy();
      if (state.mode === 'hls') server.stopTranscode(deps.id);
    },
    state,
  };
}
