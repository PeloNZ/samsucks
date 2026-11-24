# 02: TV spike on the NU7090

Status: ready-for-human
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

- [ ] Each check above has a result in `project/music/tv-spike.md`: pass or fail, with the measured value where one applies.
- [ ] The file lists the codecs that form the TV music direct-play list.
- [ ] The file states the gap between two tracks in ms (p50 of at least 5 runs).
- [ ] `spec.md` "Out of scope" and `scope.md` match the results (for example, if audio does not survive a hide, the text says music stops on exit).
