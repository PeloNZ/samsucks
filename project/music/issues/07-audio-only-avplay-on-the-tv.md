# 07: Audio-only AVPlay on the TV

Status: ready-for-agent
Blocked by: 02, 06

## What to build

Album play works on the NU7090: the TV plays the direct-play codecs the TV spike (ticket 02) confirmed. The TV backend of the player plays audio only, with no display rect and its own music codec list. The app does not block the screen saver (Q11).

- `platform/player.js` gets an audio-only path on AVPlay, beside the `<audio>` path from ticket 06.
- The music direct-play list holds the codecs ticket 02 confirmed.
- "Restart track" reopens the track, because `seekTo()` cannot reach 0.
- The player does not pause or play on `visibilitychange`.
- Music stops when the app is hidden, as `project/music/tv-spike.md` says.

Spec: `project/music/spec.md` (Playback). Facts: `project/music/research.md`.

## Acceptance criteria

- [ ] Tests are written and seen failing first for the audio-only open and close sequence, with a fake AVPlay.
- [ ] The audio path opens no display rect.
- [ ] Each codec in the TV spike result plays on the NU7090 (a human checks this and records it in the ticket).
- [ ] The app does not call the screen-saver API.
- [ ] Hiding the app stops music.
- [ ] Every new web API works in Chromium 56.
- [ ] `tsc -p jsconfig.json` has zero errors; `./scripts/dev.sh ./scripts/check.sh` passes.
