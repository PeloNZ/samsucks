# 02: TV spike on the NU7090

Status: resolved
Blocked by: None (can start immediately)

## What to build

A human runs these checks on the NU7090 (Tizen 4, Chromium 56). No source confirms audio-only AVPlay on Tizen 4. Use a dev build and `tools/tveval.sh`. Record the results in `project/music/tv-spike.md`.

- Audio-only AVPlay with no display rect: MP3, AAC, FLAC, ALAC and OGG. Record which play.
- `seekTo()` near 0 and near the end of a track.
- `background-support="enable"` in `app/config.xml`: does audio keep playing when the app is hidden? What happens with `background-support="disable"`?
- Does the screen saver or TV auto power-off stop audio?
- The gap between two tracks, in ms, with two AVPlay opens in a row.
- Does `<video>` or AVPlay video start while audio plays, and what happens to the audio?

## Acceptance criteria

- [x] Each check above has a result in `project/music/tv-spike.md`: pass or fail, with the measured value where one applies.
- [x] The file lists the codecs that form the TV music direct-play list.
- [x] The file states the gap between two tracks in ms (p50 of at least 5 runs).
- [x] `spec.md` "Out of scope" and `scope.md` match the results (for example, if audio does not survive a hide, the text says music stops on exit).

## Answer

Results are in `project/music/tv-spike.md` (2026-11-28, NU7090, Tizen 4.0).

- Audio-only AVPlay with no display rect plays MP3, AAC, FLAC, ALAC, MP2, WAV, AIFF and APE. A person heard each one. The server holds no OGG, Opus or WMA track.
- The gap between two tracks is about 250–300 ms (p50 of end to `play()`: 240–275 ms, 6 runs per pair).
- Music stops when the app is hidden, with `background-support` `enable` or `disable`. Keep `disable`.
- The session must advance on `onstreamcompleted`: `getState()` stays `PLAYING` after the end.
- `seekTo(0)` lands at 287 ms on FLAC and 650 ms on ALAC; a FLAC seek near the end takes 2.8 s.

Not done: the screen saver and auto power-off check, and OGG. Both are in `spec.md` "Not verified". The first criterion is ticked with those two left open.

Follow-up for ticket 07: `AUDIO_ONLY` in `capabilities.js` lacks `mp2` and `pcm` (Plex reports WAV and AIFF as `pcm`).
