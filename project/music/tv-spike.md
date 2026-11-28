# Music: TV spike on the NU7090 (ticket 02)

Run 2026-11-28 on the dev TV: Samsung NU7090 (2018), Tizen 4.0, Chromium 56. Dev build, driven by `tools/tveval.sh`. Tracks came from the user's server (PMS 1.43.5, no Plex Pass) as direct files: `server.uri + Part.key + ?X-Plex-Token`. A person listened to each format on the TV.

## Results

| Check | Result |
|---|---|
| Audio-only AVPlay, no display rect | Pass. `open`, `prepareAsync`, `play` with no `setDisplayRect`. MP3, AAC, FLAC, ALAC, MP2, WAV, AIFF and APE all play and are heard. Prepare takes 180–830 ms; the first `oncurrentplaytime` comes 690–1350 ms after `open`. |
| OGG | Not tested: the server holds no OGG, Opus or WMA track. |
| `seekTo()` near 0 | Pass, with an offset. MP3 and AAC land within 10 ms. FLAC lands at 287 ms and ALAC at 650 ms for `seekTo(0)`. A seek takes 90–210 ms. |
| `seekTo()` near the end | Pass. `seekTo(duration − 3000)` works on all four; `onstreamcompleted` fires. A FLAC seek near the end takes 2.8 s; the others take 60–160 ms. `seekTo` past the end fails with `InvalidValuesError`. |
| State after the end | `onstreamcompleted` fires, but `getState()` still returns `PLAYING`. The session must use the event, not the state. |
| Gap between two tracks | See "Track gap". |
| `background-support="disable"`, app hidden | Fail. JS stops at once (`visibilitychange hidden=true`, then no log line). When the user opened the app again 8 min later it started fresh (new `boot`); the music state was gone. |
| `background-support="enable"`, app hidden | Fail. JS keeps running, but the TV pauses AVPlay on hide. `play()` then sets the state to `PLAYING` but the time does not move. A new `open` while hidden fails with `PLAYER_ERROR_NOT_SUPPORTED_FORMAT`. |
| Screen saver and auto power-off | Not tested. They need a long wait with the TV's Auto Protection Time and Auto Power Off set short. |
| `<video>` starts while AVPlay audio plays | The video plays. AVPlay goes to `PAUSED` and stays there after the video is removed; `play()` resumes it from the same point. |
| AVPlay video while AVPlay audio plays | AVPlay is one object: opening a movie closes the music. This follows from the API; it was not run as a separate test. |

## Track gap

Track A was seeked to 1.5 s before its end. On `onstreamcompleted` the test called `stop`, `close`, `open(B)`, `prepareAsync`, `play`. Six runs per pair.

| Pair | End → `play()` (p50) | End → first `oncurrentplaytime` (p50) | Position at that first event |
|---|---|---|---|
| MP3 → AAC | 275 ms (245–318) | 795 ms (752–828) | about 500 ms |
| FLAC → ALAC | 240 ms (217–263) | 748 ms (722–777) | about 1110 ms (ALAC starts with an offset, see seek) |

Close and open take 70–120 ms; prepare takes 140–210 ms. The first time event reports a position of about 500 ms, so audio starts before that event. The audible gap is between the two columns, close to the first: about 250–300 ms. Nobody measured it by ear.

## TV music direct-play list

Heard on the NU7090: `mp3`, `aac` (mp4), `flac`, `alac` (mp4), `mp2`, `pcm` (wav, aiff), `ape`.

Plex reports WAV and AIFF as `audioCodec: pcm`. `AUDIO_ONLY` in `app/js/platform/capabilities.js` holds `ogg`, `wav`, `wma` and `aiff` but not `mp2` or `pcm`. Ticket 07 sets the list from this table. `ogg`, `vorbis`, `opus` and `wma` are untested.

## What this changes

- Music stops when the app is hidden, on either `background-support` value. Keep `disable`.
- A hidden app can be closed by the TV. Resume after relaunch (ticket 12) needs the stored queue, not in-memory state.
- The session advances on `onstreamcompleted`, not on `getState()`.
- Plan for a gap of about 250–300 ms between tracks.
