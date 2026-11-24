# Music: scope

Status: needs-triage
Size: L
Depends on: a TV spike on the NU7090 (first ticket)
Source: `project/roadmap/issues/02-music-photo-playback-tizen.md`
Research: `project/music/research.md`
UX research: `project/music/ux-research.md`
Prototype verdict: `project/music/prototype-verdict.md`
Spec: `project/music/spec.md`

## Scope

- Music sections (`artist`) appear on Home and in the library list as a feature on the registry (`app/js/features/`). Item types 8 (artist), 9 (album) and 10 (track) get registry entries: art, title, subtitle, row kind, open and play routes.
- The play queue lives on the server (`POST /playQueues`). The TV holds a window of it.
- A music session module holds the queue ID, window, current track, shuffle, repeat and timeline reports. It lives outside any screen, so it survives navigation.
- Audio-only player path in `platform/player.js`: no display rect, a separate music codec list, an `<audio>` backend in browsers.
- New screens: now-playing, artist, album list. New square tile for albums and artists.
- Starting a movie stops music.
- Both refactors in ADR 0003 (item presentation, playback session) are built.

## First ticket

A TV spike by a human on the NU7090:

- Audio-only AVPlay: MP3, AAC, FLAC, ALAC and OGG.
- `background-support="enable"`: does audio keep playing when the app is hidden?
- Does the screen saver or TV auto power-off stop audio?
- `/audio/:/transcode/universal/start` against `/music/:/transcode/universal/start`: which one the server accepts, and the profile it needs.
- Does `/:/timeline` for a track count a play with `playQueueItemID`?
- `POST /playQueues` for an album, a playlist, a station and a shuffled album, and a station on a server with no Plex Pass.

The full list is in `project/music/spec.md`. Record the response shapes for the fake Plex.

## Out of scope

- Gapless playback. AVPlay has no gapless call. Plan for a small gap.
- Music over photos.
- Background play while `background-support` is `disable`. Music stops when the user leaves the app.
- Photos (see `project/photos/scope.md`).

## Perf

Measure the gap between two tracks on the TV.
