# Music: Plex API and Tizen playback limits

Source: `research/music-photo-playback.md` on local branch `research/music-photo-playback`, split for music. Ticket: `project/roadmap/issues/02-music-photo-playback-tizen.md`.

Nothing here was run on a TV. Every TV behaviour comes from Samsung docs, forum posts or other projects. Section "Not verified" lists what to test first.

## Short answer

- Music is size L. It needs a player that lives outside the player screen, an audio-only AVPlay path, a queue, and a now-playing screen. The Plex calls are simple. The TV behaviour is the risk.
- The library, search, nav and tile code only know `movie`, `show`, `episode`, `season` and `clip` today.

## Plex API calls

Paths and fields come from python-plexapi unless marked otherwise. All calls use the existing `Server.get`, `Server.url` and `Server.image` helpers. The server returns the same JSON `MediaContainer` shape as for video.

Library type for music is `artist`. Numeric item types: artist 8, album 9, track 10.

| Need | Call |
|---|---|
| List music sections | `GET /library/sections`, keep `type === 'artist'` |
| Artists, albums, tracks in a section | `GET /library/sections/{id}/all?type=8`, `type=9`, `type=10` (same paging params the grid uses today) |
| Albums of an artist | `GET /library/metadata/{artistKey}/children` |
| Tracks of an album | `GET /library/metadata/{albumKey}/children` |
| All tracks of an artist | `GET /library/metadata/{artistKey}/allLeaves` |
| Hubs, recent, search | Existing `/hubs/sections/{id}` and `/hubs/search`. Add `artist`, `album`, `track` to `SUPPORTED_HUB_TYPES`. |
| Cover art | Existing `Server.image(thumb, w, h)`. Album art is square, so request square sizes. |
| Track file | `GET {uri}{Media[0].Part[0].key}?X-Plex-Token=...` (direct play, same as video) |
| Track codec facts | `Media[0].audioCodec`, `container`, `bitrate`; `Part[0].Stream[]` with `codec`, `samplingRate`, `bitDepth`, `channels` |
| Convert a track | `GET /audio/:/transcode/universal/start.m3u8?path=/library/metadata/{key}&protocol=hls&...` (python-plexapi builds `/audio/...`; a forum post uses `/music/...`. Test which one the server accepts.) |
| Report progress | `GET /:/timeline?ratingKey=&key=/library/metadata/{key}&identifier=com.plexapp.plugins.library&time={ms}&state=playing\|paused\|stopped&duration={ms}`. `Server.timeline()` already sends this. |
| Mark played | Existing `/:/scrobble` |
| Play queue (optional) | `POST /playQueues?type=audio&uri=server://{machineIdentifier}/com.plexapp.plugins.library{key}&shuffle=0\|1&repeat=0\|1&continuous=0\|1&key={startItemKey}`. Read it with `GET /playQueues/{id}?own=1&window=50&includeBefore=1&includeAfter=1`. Change it with `PUT /playQueues/{id}`, `PUT .../items/{itemId}/move?after=`, `DELETE .../items/{itemId}`, `DELETE .../items`. |

Decision: build the queue on the client first. Do not call `/playQueues` in the first release. A server queue only adds value for server-side shuffle, "continuous" radio and sync with other Plex apps. None is needed to play an album.

Timeline for music: python-plexapi sends only `ratingKey`, `key`, `identifier`, `time`, `state`, `duration`. Whether `playQueueItemID` or `hasMDE` is required for the server to count a play is not verified.

Music transcode URL from a forum post (the author's own reconstruction, not confirmed): `/music/:/transcode/universal/start.m3u8?path=&directStreamAudio=1&protocol=hls&directPlay=1&hasMDE=1&download=0&X-Plex-Client-Profile-Extra=add-transcode-target(type=musicProfile&context=streaming&protocol=hls&container=mpegts&audioCodec=aac,mp3)` plus the identity params. The same post reports a 400 until a client profile was given. This matches the video quirk in `CLAUDE.md`. Expect to call a `/decision` first and to send `X-Plex-Platform=Samsung`.

## What AVPlay and `<audio>` can do on Tizen 4

### AVPlay (Samsung page, verified)

- States: `NONE`, `IDLE`, `READY`, `PLAYING`, `PAUSED`. `open()` works in `NONE` or `IDLE`. `prepareAsync()` leads to `READY`. `stop()` and `close()` free the player.
- `open()` takes a remote URL. AVPlay cannot send headers, so the URL carries the token. `client.js` already does this.
- Audio-only playback: the AVPlay page does not mention it. The FAQ (Q20) tells you to set `setDisplayRect()` when you hear audio but see no video. This implies AVPlay accepts audio files and treats the display rect as optional. No page states it. Test with an MP3 and a FLAC on the 2018 TV.
- Default buffer: 32 MB or 10 s of data, 20 s time-out. Minimum 4 s.
- `seekTo()` cannot go to 0 ms or the end (FAQ Q23). "Restart track" must reopen the track.
- `suspend()` and `restore()` exist for when the app goes to the background. Samsung gives no detail.
- FAQ Q4: do not call `pause()` and `play()` yourself when the app is hidden and resumed. `screens/player.js` does call `togglePause()` on `visibilitychange`. This is a risk for video today and for music later.
- A `<video>` element and an AVPlay instance cannot play at the same time (FAQ Q6). Do not draw a `<video>` visualiser beside AVPlay audio.
- `setStreamingProperty` options: `COOKIE`, `USER_AGENT`, `PREBUFFER_MODE`, `ADAPTIVE_INFO`, `SET_MODE_4K`, and a few others. None targets audio or gapless.
- Gapless: the AVPlay page has no `setNextPlaylist` and no gapless call. The "Seamless Playback Using AVPlay" guide lists Signage as its only device. `webapis.avplaystore.getPlayer()` appears in the multiview example, a Tizen 6.5 feature. No Samsung statement says a TV supports a second AVPlay instance on Tizen 4.
- The only third-party evidence (Sonance, Tizen 5.0+, a 2019 TV) claims "near-gapless" by pre-buffering the next track. It is not a measurement and not Tizen 4.

### `<audio>` and HTML5 (Samsung guide, verified in part)

- Samsung says common formats play in the HTML5 `<video>` and `<audio>` elements. AVPlay is for features HTML5 lacks: adaptive streaming, more subtitle formats, 4K.
- Samsung lists no HTML5 vs AVPlay difference for audio formats.
- Chromium 56 has `<audio>`, Web Audio and Media Source Extensions. It has no `navigator.mediaSession` (general browser knowledge, not checked in Samsung docs). Remote media keys go through `tizen.tvinputdevice`, which `platform/tizen.js` already registers.
- Gapless with `<audio>`: two elements, start the second near the end of the first. Expect a short gap. True gapless needs Web Audio decode of the whole next track, which costs memory on a slow 2018 TV. Not verified.

### Audio codecs (Samsung Media Specifications, verified)

The audio table lists: MP3, AAC (`.m4a`, `.mpa`, `.aac`), FLAC, OGG/Vorbis, WMA (up to WMA 10 Pro 5.1; no lossless), WAV, MIDI, APE, AIFF, ALAC.

- The table has no model-year column and no sample-rate limits. It does not say which of these a 2018 TV (Tizen 4.0) decodes. It does not list Opus, DTS, AC3 or EAC3 as music formats.
- The repo's `DIRECT.audio` list in `screens/player.js` (video-file audio) includes `opus`. Do not reuse it for music. Build a separate music list.
- Plan: direct play `mp3`, `aac`, `flac`, `vorbis` and `wav`/`pcm`. Convert everything else (ALAC, APE, WMA lossless, DSD, Opus) through Plex to AAC or MP3 over HLS. If the 2018 TV cannot play FLAC, convert it too. Test first.

### Screen saver and sleep

- Samsung guide (verified): use `webapis.appcommon.setScreenSaver()`. Turn it off when playback starts. Turn it on when playback pauses or stops. The app must enable and disable it correctly to be published on Samsung's store. No privilege is needed.
- If the TV setting "Auto Protection Time" is off, the calls do nothing (Samsung guide).
- A Samsung forum thread reports the success callback fires for `SCREEN_SAVER_ON` on Tizen 5.5 and 6.5 but the screen saver never shows. Not Tizen 4. Not verified here.
- Music with a still "now playing" screen is a choice. Burn-in protection says leave the screen saver on. Samsung says nothing about whether the screen saver stops audio. Not verified.
- TV auto power-off after hours with no input: no Samsung page found. Not verified.
- `app/config.xml` has `background-support="disable"`. When the user presses Home or opens another app, the app is suspended and music stops. Whether `enable` keeps AVPlay audio alive on a TV is not verified.

## Gaps and risks

1. Audio-only AVPlay on Tizen 4 is not confirmed by any source. Test on the NU7090 first.
2. Gapless is not a documented feature on TVs. Plan for a small gap. Treat gapless as a later, separate item.
3. Which codecs the 2018 TV plays is not documented. The conversion fallback covers it, and it adds server load.
4. The Plex music transcode URL is only known from a forum post and python-plexapi. The 400 error and the `/audio` vs `/music` path need a test against the real server.
5. Music must outlive the screen. Today `PlayerScreen.teardown()` destroys the player and sets the screen saver back on. A music session must also survive when the user opens a movie. A video and a music session cannot both use AVPlay at once (assume one decoder). Starting a movie must stop music.
6. `background-support="disable"` ends music when the user leaves the app. This is a product limit, not a bug.
7. `visibilitychange` calls `togglePause()` in the video code. Samsung FAQ Q4 says not to call `pause()` and `play()` on hide and resume. Check this for music.
8. Remote keys: the remote has no next or previous track key. `ff` and `rw` are seek keys today. Pick a mapping (for example `ff` and `rw` as next and previous, and left and right as seek on the now-playing screen).
9. Timeline for music: whether Plex counts a play without `playQueueItemID` is not verified. If it does not, the client queue needs `/playQueues` after all.

## What changes in today's code

ADR 0003 says music is the second feature, after the item-presentation and playback-session refactors. ADR 0004 says new types add "one adapter entry for art, title, subtitle, badge, open and play".

| Area | Today | Change |
|---|---|---|
| `plex/server.js` | `sections()` keeps only `movie` and `show`. `SUPPORTED_HUB_TYPES` has video types only. `transcodeUrl()` is video-only. | Keep `artist` sections. Add hub types. Add `audioTranscodeUrl()` and optional `playQueue*()` later. `children()` already works for albums. |
| Item adapters (ADR 0004) | Type checks are spread over `nav.js`, `home.js`, `detail.js`, `search.js`, `library.js`, `ui/tile.js`. | Add adapter entries for `artist`, `album`, `track`. |
| `nav.js` | `openItem` pushes `DetailScreen`; `playItem` pushes `PlayerScreen`. | Route `track` and `album` play to the music session. Route `artist` and `album` open to a list screen. |
| `platform/player.js` | One video backend object, owned by a screen. AVPlay gets a display rect and a letter-box method. | Add an audio mode: no display rect, an `<audio>` backend for browsers, a music codec list. `createPlayer` stays the one entry point. |
| `screens/player.js` | Playback session, timeline, OSD and subtitles live in one screen closure. | Split the playback session (open, timeline, end, next item) from the screen. Music reuses the session and has its own screen. |
| New: music session module | none | Holds the queue, current track, shuffle, repeat, timeline reports, next-track pre-buffer. Lives in a module, not a screen. |
| New screens | none | Now-playing, artist, album list. |
| `ui/grid.js`, `ui/row.js`, `ui/tile.js` | Tile kinds: poster, wide, episode. Fixed sizes. | Add a square tile for albums and artists. The pool and `transform` rules stay the same. |
| `platform/tizen.js` | `setScreenSaver` helper exists. | No change. |
| `app/config.xml` | `background-support="disable"` | Keep for now. Revisit only if a TV test shows `enable` keeps audio. |

## Effort: L

- New playback model (queue, next, previous, shuffle, repeat) that does not exist today.
- A session that outlives screens, plus a rule that a movie stops music.
- Audio-only AVPlay path with an unconfirmed TV behaviour, an untested codec list, and a Plex audio transcode URL known only from forums.
- Three to four new screens and a new tile shape.
- Gapless is not promised. If wanted, it adds a spike for a second player or two `<audio>` elements.

## Not verified (test or read next)

- Audio-only AVPlay on Tizen 4.0 (2018 NU7090): plays MP3, FLAC, AAC, OGG?
- Whether FLAC and ALAC decode on the 2018 TV.
- Whether a second AVPlay instance, or `avplaystore.getPlayer()`, works on Tizen 4.
- Gap length between two `<audio>` elements on the 2018 TV.
- Whether `background-support="enable"` keeps audio when the app is hidden.
- Whether the screen saver or TV auto power-off stops AVPlay audio.
- Whether `setScreenSaver(false)` works on Tizen 4 with Auto Protection Time on.
- `/audio/:/transcode/universal/start` vs `/music/:/transcode/universal/start` on the current PMS, and its required profile.
- Whether `/:/timeline` for tracks needs `playQueueItemID` or `hasMDE` for a play to count.
- Plex's official page for each endpoint (only the index at developer.plex.tv/pms was read).
