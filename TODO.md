# To do

Ranked by household value. None are started.

1. Playback info panel: `info` opens mode, streams, bitrate and transcode reason; dev builds add counters. Size M. Depends on nothing. Scope: `project/playback-info/scope.md`.
2. Photo library: photo sections, albums as grids, full-screen photos. Size M. Depends on a live Plex photo check. Scope: `project/photos/scope.md`.
3. Music now-playing redesign: a full-screen now-playing screen like the Spotify TV app, plus a MilkDrop-style visualiser. Size L. Build the screen first; the visualiser is a separate step. The visualiser depends on a TV spike: whether AVPlay `setSoundAnalysisListener` (deprecated since 2.4) still sends bands on the NU7090, whether Tizen 4.0 exposes WebGL 2, and the frame cost of DOM bars, WebGL 1 and 2D canvas. Research: `project/music-now-playing/research.md`. No scope yet.
4. UI changes (assets, icons, fonts). Size S as one prototype ticket. Depends on the feature scopes. The goal is unknown.

## Open tickets in other features

- Music play state: three open questions (media keys and cancel while a play loads, Similar albums re-entry). Needs triage. `project/music-polish/issues/13-play-state-open-questions.md`.
- Library module: remove `library-view.js`, rename the screen test. Ready for agent. `project/library-module/issues/06-remove-library-view.md`.
- Bug: `plex-api` skill `call.mjs` cuts piped JSON at 64 KB. Ready for agent. `project/bugs/issues/12-plex-api-call-truncates-piped-output.md`.
- Bug: detail screen cut off at the top on the NU7090. Needs a TV repro (03), then the fix (04). `project/bugs/issues/03-detail-cut-off-find-trigger.md`.
- Front-end browser tests: spec and five tickets, ready for agent. `project/frontend-testing/spec.md`.
- Human checks: feature registry 07 (TV perf gate); users-ratings 01, 02, 03, 04, 07; build-ci 01, 02, 04, 05, 06, 07. The code is merged; the tickets wait on TV or release checks.

## Done

Library sort direction and filters (`project/library-filters/`), music (`project/music/`), music artist and album pages (`project/music-artist-album/`), music polish (`project/music-polish/`, except ticket 13).
