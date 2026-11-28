# 07: Audio-only AVPlay on the TV

Status: ready-for-human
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

- [x] Tests are written and seen failing first for the audio-only open and close sequence, with a fake AVPlay.
- [x] The audio path opens no display rect.
- [ ] Each codec in the TV spike result plays on the NU7090 (a human checks this and records it in the ticket).
- [x] The app does not call the screen-saver API.
- [ ] Hiding the app stops music (unit tests pass; the TV check confirms it).
- [x] Every new web API works in Chromium 56.
- [x] `tsc -p jsconfig.json` has zero errors; `./scripts/dev.sh ./scripts/check.sh` passes.

## Answer

The TV plays music through audio-only AVPlay; a browser keeps `<audio>`. The listening check on the NU7090 is still open.

Built:
- `createAudioPlayer` in `app/js/platform/player.js` returns `avplayAudio` when `webapis.avplay` exists. `open` runs `stop`/`close` on the current track, then `open`, `setListener`, `prepareAsync`, `play`. It calls no `setDisplayRect` and makes no `<object>`.
- `stop` closes AVPlay only while music holds it, so a stop after a video took AVPlay leaves the video alone. A prepare answer that comes after a stop or a newer open does not play.
- `restart()` on both backends. AVPlay reopens the track; `<audio>` sets `currentTime = 0`. The `AudioPlayer` type in `music/session.js` lists it. Nothing calls it yet; ticket 08 adds the control.
- A failed prepare, an `onerror` event and a throwing `open` each call `onError`. The session then stops and logs, as in ticket 06.
- `AUDIO_ONLY` in `app/js/platform/capabilities.js` is now `mp3`, `aac`, `flac`, `alac`, `mp2`, `pcm`, `ape`. `ogg`, `wav`, `wma` and `aiff` are gone: WAV and AIFF arrive as `pcm`, and the rest are untested.
- The player adds no `visibilitychange` listener and makes no screen-saver call. The session's stop on hide (ticket 06) now runs `stop`/`close` on AVPlay.

Tests: `test/audio-player.test.mjs` (16, fake AVPlay and fake `<audio>`) and one codec-list test in `test/policy.test.mjs`. The end-of-stream, screen-saver and visibility tests passed when first written, because the code already behaved that way; each one failed when that code was broken.

Not verified: playback on the NU7090, and whether AVPlay audio plays with no `<object type="application/avplayer">` in the page. The TV check settles both. "Hiding the app stops music" rests on unit tests; the TV check confirms it.

### TV check (human)

Run `./scripts/deploy.sh --dev`. Play one album of each codec and record the result here: `mp3`, `aac`, `flac`, `alac`, `mp2`, `pcm` (WAV), `pcm` (AIFF), `ape`. Also check that the next track follows. Then press Home during a track and return within a few seconds: expect no sound and no playing marker, and Play starts a track again.

| Codec | Plays | Next track follows |
|---|---|---|
| mp3 | | |
| aac | | |
| flac | | |
| alac | | |
| mp2 | | |
| pcm (wav) | | |
| pcm (aiff) | | |
| ape | | |
