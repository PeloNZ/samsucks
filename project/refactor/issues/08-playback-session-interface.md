# Playback session: module interface and capabilities table

Type: grilling
Status: resolved
Blocked by: 02, 03

## Question

What is the interface of the playback session module (deepening candidate 2, review A7 and B5)? Read `notes/architecture-deepening.md` candidate 2, the answer on ticket 02, the answer on roadmap ticket 02 (music), and `screens/player.js`.

- Split `player.js` (626 lines): which parts stay in the view (OSD, track panel, up-next) and which move (direct-or-HLS choice, transcode decision, seek, timeline, track mapping)?
- `platform/capabilities.js`: the codec table per model year, from ticket 02. How does a TV report its year?
- The Plex server is injected. The fake player is the test adapter. What is the interface a fake must meet?
- Music needs a session that outlives screens, and must stop video (and the reverse). Does this slice leave room for that without building it? Is the event emitter needed here (fog item)?
- `player.js` imports `plex/client.request` directly. Remove that import.
- Which tests prove `decideMode`, `nextEpisode` and timeline reports? Which parts need a TV check?

Record the spec fields in the answer.


## Answer

Decision: split `screens/player.js` into a playback session module and a view; capabilities move to `platform/`. Accepted by the user in round 1 (Q1 to Q6).

### Spec fields

**Files**
- New: `app/js/playback/policy.js`, `app/js/playback/session.js`, `app/js/platform/capabilities.js`, `test/policy.test.mjs`, `test/session.test.mjs`.
- Edit: `screens/player.js` (view only; drops the `DIRECT` table, `decideMode`, `open`, `applyTracks`, `syncSidecar`, `commitSeek` logic, `choose` logic, `report`, `nextEpisode`, `cleanSubtitle`, and the `plex/client` import), `plex/server.js` (adds `startTranscode` and `sidecarText`), `player/subtitles.js` (stays; the session imports `parseSubtitles` and `CueTrack`).
- `platform/player.js` is unchanged. Its backend interface is the seam.
- `GLOSSARY.md`: Playback session, Direct play, HLS fallback, Capabilities (added).

**What stays in the view** (`screens/player.js`): OSD and progress bar, the seek-preview ladder (10 s, 30 s, 60 s, 180 s; commit after 900 ms), track panel, up-next countdown, error text, key handling, router exit, screen saver, visibility handler. The view builds `deps` and calls the session.

**JSDoc interface** (`playback/session.js`)
```js
/**
 * @typedef {object} PlaybackState
 * @property {object} item
 * @property {number} position   ms, base-adjusted
 * @property {number} duration   ms
 * @property {boolean} paused
 * @property {boolean} started
 * @property {'direct'|'hls'} mode
 * @property {object|null} audioStream
 * @property {object|null} subStream
 * @property {object[]} audioStreams
 * @property {object[]} subtitleStreams
 */
/**
 * @typedef {object} PlaybackListener
 * @property {(s: PlaybackState) => void} onLoaded      After metadata, before open.
 * @property {(position: number) => void} onTime
 * @property {(on: boolean) => void} onBuffering        Also covers the open and seek spinner.
 * @property {(paused: boolean) => void} onPause
 * @property {(text: string) => void} onSubtitle        Already cleaned.
 * @property {() => void} onEnded
 * @property {(message: string) => void} onError        Only after the HLS fallback also failed.
 */
/**
 * @typedef {object} PlaybackDeps
 * @property {object} server   Plex server: metadata, url, startTranscode, sidecarText, timeline, selectStreams, stopTranscode, children.
 * @property {(listener: object) => object} createPlayer   Backend factory (platform/player.js interface).
 * @property {object} caps     From capabilitiesFor().
 * @property {{now, setTimeout, clearTimeout, setInterval, clearInterval}} timers
 * @property {string} id       Play session id.
 * @property {() => boolean} muteTimeline   Dev hook; false in release.
 */
/** @param {PlaybackDeps} deps @param {PlaybackListener} listener */
export function createPlayback(deps, listener) {
  return {
    /** Metadata, choose streams and mode, open, play. */  start(item, { offset }) {},
    /** @returns {boolean} the new paused value */           togglePause() {},
    /** Direct: player.seek. HLS: reopen at ms. Resumes if paused. */ seek(ms) {},
    /** Persist selection to Plex; remap in direct, reopen when HLS needs it. */ choose({ audio, subtitle }) {},
    /** Next episode in the season, else first of the next season, else null. */ next() {},
    suspend() {}, resume() {},
    /** The stop call: reports stopped once, stops the transcode in HLS, destroys the backend. */ destroy() {},
    state,
  };
}
```
- `playback/policy.js`: `decideMode({ media, audioStream, subStream, caps }) -> 'direct'|'hls'`, plus `streamsOf`, `isEmbeddedText`, `isSidecarText`. Pure.
- Fallback rule: a direct-play failure reopens once as HLS at the current position (`triedFallback`); a second failure calls `onError`.
- `Server.startTranscode(item, opts) -> Promise<url>`: builds the `start.m3u8` URL, runs `/decision` first (PMS 1.42 rule), throws when `generalDecisionCode >= 2000`. `Server.sidecarText(key) -> Promise<string>`. `player.js` stops importing `plex/client.request` and calling `fetch`.

**Fake player interface**: the `platform/player.js` backend: `open(url, { uhd })`, `prepare() -> Promise`, `play()`, `pause()`, `seek(ms) -> Promise`, `time()`, `tracks() -> { audio: number[], text: number[] }`, `selectAudio(i)`, `selectText(i|null)`, `close()`, `destroy()`. The fake also receives the backend listener `{ onTime, onBuffering, onEnd, onError, onSubtitle }` from `createPlayer`, so tests can fire it.

**Capabilities** (`platform/capabilities.js`)
- Table keyed by Tizen platform version: rows 4.0, 5.0, 5.5, 6.0, 6.5, from the codec research (ticket "Tizen 4 direct-play codec support").
- `capabilitiesFor(version)`: the highest row at or below `version`. A 2023 TV gets the 6.5 row.
- `deviceCapabilities()`: reads `tizen.systeminfo.getCapability('http://tizen.org/feature/platform.version')` (synchronous). Unknown or desktop browser gives the 4.0 row (more HLS, safe).
- Rules from the research: AV1 only from 5.5; VP9 only for 4K on 4.0 and 5.0; DTS on none; H.264 on all; HEVC on all in MKV, MP4 and TS; an audio-only list for music (MP3, AAC, FLAC, ALAC, OGG, WAV, WMA, AIFF, APE; per-year support unverified).
- A wrong table entry is caught at runtime by the single HLS fallback.

**Music room, emitter**
- The session touches no DOM, router or screen. A later holder module can keep one session across screens.
- `destroy()` is the stop call. The music slice holds one active session so video stops music and the reverse. Nothing is built for that now.
- No event emitter: playback has one consumer (the view), so one listener bag is enough. The music slice adds a `subscribe` call if a mini-player needs a second consumer. The shared event emitter fog item is cleared: neither sign-in nor playback needs it.

**Tests**
- `test/policy.test.mjs` (pure): 2018 AV1 gives `hls`; DTS gives `hls`; HEVC in MKV gives `direct` on every year; VP9 1080p on 2018 gives `hls`, 4K gives `direct`; image subtitle gives `hls`; sidecar or embedded text subtitle gives `direct`; no audio stream gives `direct`. Also `capabilitiesFor`: `'4.0'`, `'6.5'`, `'7.0'` (gets 6.5), `null` (gets 4.0).
- `test/session.test.mjs` (fake player, fake server, fake clock):
  - direct start opens `server.url(part.key)` and seeks to the offset;
  - HLS start calls `startTranscode` with the offset and audio stream id;
  - direct failure falls back once at the current position; a second failure calls `onError`;
  - seek calls `player.seek` in direct and reopens in HLS;
  - timeline sends `playing`, `paused` and `stopped`, and repeats every 10 s;
  - `destroy` sends `stopped` once and calls `stopTranscode` only in HLS;
  - audio stream 2 maps to the matching player track;
  - `next()` gives the next episode, the first of the next season, or `null`;
  - `choose` remaps without reopen in direct and for an HLS sidecar subtitle, and reopens for an HLS audio change.
- Both tests use only public calls; mocks are the Plex server, the clock and the player backend.

**TV checks** (dev TV, NU7090; cannot be tested without it)
- AVPlay `open` and `prepare`; track index mapping; HLS start; seek time base; the value `getCapability(platform.version)` returns; the fallback on a file the table wrongly allows (for example AV1).
- Open items from the codec research stay open: NU7090 tier, `<video>` container support, HLS with copied HEVC on a 2018 set.

**Perf check**: not on the scroll path, so no `__bench`. Compare the `playing after Nms` log line before and after.

**Size**: L.

**Unblocks**: music playback (reuses the session and the audio-only list), and correct direct play on 2018 and 2019 TVs.
