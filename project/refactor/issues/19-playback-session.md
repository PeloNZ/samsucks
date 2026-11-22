# 19: Playback session

Status: resolved
Blocked by: 16, 18
Parent: `project/refactor/spec.md` (slice 7, second half)
Design: `project/refactor/issues/08-playback-session-interface.md`

## What to build

One module, `playback/session.js`, owns the playback logic: mode choice, open, the HLS fallback, seek, track mapping, the timeline and the next episode. `screens/player.js` becomes a view. Music playback reuses the session. The playback info panel reads its state.

This ticket is the second half of spec slice 7 (the user split the L; ticket 18 holds the policy and the table). Slice 7 depends on slices 1 and 5, so this ticket waits for ticket 16 as well.

Read spec section 7 for the interface, the listener, the view's remaining duties and the tests. `platform/player.js` is unchanged; its backend interface is the seam. `destroy()` is the stop call. The session touches no DOM, router or screen. No event emitter.

## Acceptance criteria

- [ ] First, write `test/session.test.mjs` (fake player, fake server, fake clock). Watch it fail. Cases:
  - [ ] A direct start opens `server.url` and seeks to the offset.
  - [ ] An HLS start calls `startTranscode` with the offset and the audio id.
  - [ ] A direct failure falls back once at the current position; a second failure calls `onError`.
  - [ ] Seek is `player.seek` in direct and a reopen in HLS.
  - [ ] The timeline sends `playing`, `paused`, `stopped` and repeats every 10 s.
  - [ ] `destroy` sends `stopped` once and calls `stopTranscode` only in HLS.
  - [ ] Audio stream 2 maps to the matching player track.
  - [ ] `next()` gives the next episode, the first of the next season, or `null`.
  - [ ] `choose` remaps without a reopen in direct and for an HLS sidecar subtitle, and reopens for an HLS audio change.
- [ ] `createPlayback(deps, listener)` returns `start`, `togglePause`, `seek`, `choose`, `next`, `suspend`, `resume`, `destroy`, `state`, and uses `decideMode` from ticket 18.
- [ ] `Server` gains `startTranscode(item, opts)` (builds `start.m3u8`, runs `/decision`, throws on code >= 2000) and `sidecarText(key)`.
- [ ] `screens/player.js` keeps the OSD, seek-preview ladder, track panel, up-next countdown, error text, key handling, router exit, screen saver and visibility handler. It drops `DIRECT`, `decideMode`, `open`, `applyTracks`, `syncSidecar`, the seek commit, the `choose` logic, `report`, `nextEpisode`, `cleanSubtitle` and the `plex/client` import.
- [ ] TV checks (NU7090): AVPlay `open` and `prepare`; track index mapping; HLS start; seek time base; the fallback on a file the table wrongly allows. Compare the `playing after Nms` log with the build before. List any step not run. The open codec items from ticket 02 stay open.
- [ ] Direct play, HLS play, audio and subtitle change, seek, and next episode work on the desktop build (`<video>` backend).
- [ ] `tsc -p jsconfig.json` reports zero errors.
- [ ] `./scripts/dev.sh ./scripts/check.sh` passes.

## Comments

TV checks on the NU7090, final dev build (01384fd), 2026-11-22. Source: `build/tv-results.md`.

Passed:
- Direct play starts and plays (AVPlay `open` and `prepare`).
- Audio and subtitle change (track index mapping).
- Seek (time base).
- Next episode.

Not run, and not planned (decision 2026-11-22):
- HLS start. No transcoded title (for example one with DTS audio) was played.
- Fallback on a file the table wrongly allows.
- `playing after Nms` comparison with the build before. No value was recorded on either build.

Desktop build: not driven. `./scripts/build.sh` was not run and `build/app/` was not served; `check.sh` only shows that both bundles build. Real playback on the `<video>` backend was not tested, because there is no Plex server here. The session logic is covered by `test/session.test.mjs` (fake player, server and clock) and `test/server.test.mjs`.

Follow-up: `Server.transcodeUrl` destructures `audioStreamID` but never adds it to the URL (older than this ticket). An HLS audio change relies on the stream choice saved by `selectStreams`.
