# 06: Play an album in the browser

Status: ready-for-agent
Blocked by: 01, 04

## What to build

A user opens an album, presses Play, hears it in a desktop browser, and the next track follows when one ends. Enter on a track plays the album from that track. Shuffle on the album page starts a shuffled queue. There is no now-playing screen yet (ticket 08): playback runs with no chip and no controls beyond the page.

- Album page: cover (600 px), title, artist, year, Play, Shuffle, track list.
- A music session module lives outside any screen, so it survives navigation. It holds the queue ID, the window, the current item and the player state.
- Every play calls `POST /playQueues` (`type=audio`, `uri`, `key` for a track start, `shuffle=1` for Shuffle). The TV holds a window of 50 read with `GET /playQueues/{id}?window=50`. It reads again when the current item is within 10 items of the window end.
- Each queue item has a `playQueueItemID`.
- Direct play: the part key through the server URL. A browser uses `<audio>`.
- Starting a video stops music. Leaving the app stops music (Q10).
- The queue ID, user and server are stored for resume (ticket 12).
- Response shapes come from the ticket 01 fixtures.

Spec: `project/music/spec.md` (Album pages, Play queue, Playback).

## Acceptance criteria

- [ ] Tests are written and seen failing first for the session module, with a fake server at the network boundary and the ticket 01 fixtures: create a queue, play, advance, jump, refill the window near its end.
- [ ] Enter on a track plays the album from that track.
- [ ] Shuffle starts a queue created with `shuffle=1`.
- [ ] Starting a video stops music.
- [ ] Music stops when the user leaves the app.
- [ ] Queue ID, user and server are stored on the TV.
- [ ] `test/imports.test.mjs` passes: no work at import.
- [ ] The `music` ui-check scenario checks: album opens, Play starts a track, the next track follows.
- [ ] Every new web API and CSS feature works in Chromium 56.
- [ ] `tsc -p jsconfig.json` has zero errors; `./scripts/dev.sh ./scripts/check.sh` passes.
