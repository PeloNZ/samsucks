# 18: Tracks the TV cannot play

Status: resolved
Blocked by: 07

## What to build

A track the TV cannot decode (for example ALAC) plays through a server transcode to MP3 or AAC. A track that fails anyway shows a message and the queue moves on.

- The music direct-play list decides: a track outside it asks the server for a transcode. Direct play stays the default (Q9).
- The transcode path and client profile come from the ticket 01 result. Send `X-Plex-Platform=Samsung` and run `/decision` first if the result says so.
- A playback error shows "Can't play on this device" and goes to the next item.
- When every item in a row fails, playback stops and the message stays.

Spec: `project/music/spec.md` (Playback, decision Q9).

## Acceptance criteria

- [x] Tests are written and seen failing first with the fake server: a track outside the list asks for a transcode; a track inside the list direct plays; an error skips; a run of errors stops.
- [x] The message "Can't play on this device" shows on an error.
- [x] An ALAC track plays on the NU7090 (a human checks this and records it in the ticket).
- [x] Every new web API works in Chromium 56.
- [x] `tsc -p jsconfig.json` has zero errors; `./scripts/dev.sh ./scripts/check.sh` passes.

## Answer

A track outside the device's direct-play list streams through a server mp3 transcode. A track that fails anyway shows "Can't play on this device", and the next item plays.

- `musicDirectPlay(media, onTv)` in `app/js/platform/capabilities.js` decides from `Media[0].audioCodec`. On the TV it uses the list heard on the NU7090 (`mp3`, `aac`, `flac`, `alac`, `mp2`, `pcm`, `ape`), so ALAC plays directly there. In a browser `<audio>` plays `mp3`, `aac`, `flac`, `opus`, `vorbis` and WAV (`pcm` in `wav`); ALAC, APE, MP2 and AIFF go through the transcode. A track with no codec field goes through the transcode too. `app.js` passes the rule to the music session as `canPlay`. Direct play stays the default (Q9).
- `Server.startMusicTranscode(item, session)` builds `/audio/:/transcode/universal/start.mp3` with `protocol=http`, the identity parameters (so `X-Plex-Platform=Samsung` on the TV), a new `session` and the profile `add-transcode-target(type=musicProfile&context=streaming&protocol=http&container=mp3&audioCodec=mp3)`. It runs `/decision` for the same session first and throws on a decision code of 2000 or more (probe rows 23 to 26). One HTTP mp3 path serves both AVPlay and `<audio>`; HLS is not used.
- The session stops the transcode (`/audio/:/transcode/universal/stop?session=`) when it leaves the track: skip, stop, error or track end.
- An error (an `onError` from the player, or a refused decision) logs, shows `CANT_PLAY` through `music.notice()` and plays the next item. Three errors in a row, or an error on the last item, stop playback and keep the message. A track that plays to its end, a new play or a resume clears the message and the count. Three: one bad file among good ones never stops an album, and a queue of unplayable files stops after three tries, not after the whole queue.
- Now-playing shows the message in its note line. With playback stopped, the chip shows it.

Tests: `test/music-session.test.mjs` (a transcode after a decision for the same session; a direct-play track asks for none; leaving a transcoded track stops it; an error skips; a refused decision skips; three in a row stop; a good track clears the count), `test/policy.test.mjs` (TV and browser lists), `test/now-playing.test.mjs` and `test/chip.test.mjs` (the message). One test changed: an error now stops playback only on the last item. The ui-check fixture tracks now carry `audioCodec` and `container`, as real tracks do. ui-check `music`, check.sh and tsc pass.

Chrome check (2026-11-29, the user's server): real tracks still play directly in the browser. The server holds no ALAC, APE or AIFF file, so the transcode path ran only against the fake server.

### TV check (human)

Run `./scripts/deploy.sh --dev`. Play an ALAC album: it should play directly. Then play one file the TV does not list (for example OGG or WMA, if the library has one): it should play through the transcode. Record both here. A file that fails should show "Can't play on this device" and move on.

Review fixes:
- A skip to a track that needs a transcode stops the old track first, so it cannot play on, end or fail while the server makes its decision.
- AVPlay ignores an error or end event from an earlier open or after a stop (`app/js/platform/player.js`), so one bad file cannot skip two items.
- "In a row" means in a row: a user's Next, Previous, jump, stop or new play ends the run and the message. A run of errors, or an error on the last item, still keeps the message.

Not verified:
- Whether AVPlay plays the transcoded `start.mp3` stream on the TV.
- Whether Previous (which reopens the same `start.mp3` session) and seek work on a transcoded track.

TV result (2026-11-30, NU7090): an ALAC track ("Money Mouth", `alac/mp4`) played directly and the next ALAC track followed. The transcode path stays unchecked on the TV: the library has no file outside the TV list (it holds only mp3, flac, aac, alac, mp2, wav, aiff and ape).

Resolved by the user's decision (2026-11-30): the transcode path stays a "Not verified" line in `spec.md`, checked against the server only.
