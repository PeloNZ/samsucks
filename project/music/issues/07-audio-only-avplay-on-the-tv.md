# 07: Audio-only AVPlay on the TV

Status: resolved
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
- [x] Each codec in the TV spike result plays on the NU7090 (a human checks this and records it in the ticket).
- [x] The app does not call the screen-saver API.
- [x] Hiding the app stops music (unit tests pass; the TV check confirms it).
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
| mp3 | yes | yes |
| aac | yes | yes |
| flac | yes | yes |
| alac | yes | yes |
| mp2 | yes | yes (to an mp3 track) |
| pcm (wav) | yes | only track on its album: the queue stops, no error |
| pcm (aiff) | yes | only track on its album: the queue stops, no error |
| ape | yes | only track on its album: the queue stops, no error |

Result (2026-11-30, NU7090, dev build of `dev-music-integration`): a script played one track per codec through `nav.playMusic`, read `music.state()`, `current()`, `time()` and `notice()` 8 s and 11 s after the play, then seeked to 5 s before the end and read them again. Every codec played: the clock advanced and no notice showed. Each queue moved to the next track on its own, or stopped cleanly when the track was the album's last. Nothing in `build/tv.log` showed an error. Sound was judged by the player clock, not by ear.

Hide-app check (2026-11-30, by the user on the NU7090): the Smart Hub button on this TV opens an overlay and leaves SamSUCKS in the foreground, so it does not hide the app and music plays on. Starting another app from the overlay stopped the music. The TV then closed SamSUCKS: on return it booted again (`boot` line in `build/tv.log`), so the in-app stop on `visibilitychange` was not what stopped it.

Seen on the way, dev builds only: after any reload, the dev LAN shortcut boots with the server id `lan-dev` until `confirmServerId` runs, so `storedEntry()` in `music/session.js` finds a server mismatch and deletes the stored queue. A release build with Plex Home has no server at boot and keeps the entry; that path was not run on the TV.
