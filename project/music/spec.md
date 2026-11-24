# Music: spec

Status: needs-triage
Size: L
Date: 2026-11-24
Scope: `project/music/scope.md`
Research: `project/music/research.md`, `project/music/ux-research.md`, `project/music/samsung-tv-design-rules.md`, `project/music/plex-pass-replication.md`
Prototype: branch `dev-music-prototype`. It is a reference only. Rewrite each part test-first. Verdict: `project/music/prototype-verdict.md`.

The user's server has no Plex Pass. Every feature in v1 must work without one.

## Decisions

| # | Decision |
|---|---|
| Q1 | The spec is this file, linked from `scope.md`. |
| Q2 | v1 has Playlists, Search, Ratings and server stations, on top of the prototype's features. |
| Q3 | The app reports play state with `/:/timeline` and counts plays with `/:/scrobble`. |
| Q4 | Audiobook libraries have the same section type as Music. v1 treats them as music. |
| Q5 | Every play goes through a server play queue. The TV holds a window of it. |
| Q6 | The main Home top bar changes (no server name, no Home item) are their own ticket and ship first. |
| Q7 | Play/Pause toggles. FF and RW seek 10 s. `MediaTrackNext` and `MediaTrackPrevious` skip a track. Now-playing has Previous and Next buttons. |
| Q8 | The chip takes focus on every page and opens now-playing. |
| Q9 | A track the TV cannot play is transcoded to MP3 or AAC. Direct play is the default. |
| Q10 | Music stops when the user leaves the app. |
| Q11 | The app does not block the screen saver. |
| Q12 | The user sets stars from a button on now-playing only. |
| Q13 | Music search is in the global Search screen only. |
| Q14 | Music tabs: Discover, Albums, Artists, Playlists. |
| Q15 | The main Home shows no music rows. |
| Q16 | The now-playing background uses the cover's `UltraBlurColors`. |
| Q17 | Rewrite test-first. The prototype is a reference. |
| Q19 | Discover shows radio stations. It hides the Mix Builders. |
| Q20 | Stations are one row in Discover. |
| Q21 | The server shuffles. Repeat is handled as the requirements below say. |
| Q22 | After a relaunch, the chip offers to resume the last queue. |
| Q23 | Now-playing shows 5 Up next rows. The TV fetches a window of 50. |

## Requirements

### Music tab

- The feature module adds item types 8 (artist), 9 (album) and 10 (track) to the registry. Each has art, title, subtitle, row kind, open route and play route.
- The module adds the section type `artist`. The Home top bar then shows the Music library.
- Audiobook libraries use the same section type and show as music.
- The tabs are Discover, Albums, Artists, Playlists, in this order.
- Back from the Music tab returns to the main Home.
- Album tiles read "Artist · year". Every album list and view shows the year.
- Tiles are square, 240 px, six per row.

### Discover

- Discover shows the hubs from `GET /hubs/sections/{id}`, in the order the server sends them.
- A Stations row sits first. It holds the radio stations from the hub with context `hub.music.stations`. It does not hold the Mix Builders.
- The request adds `includeStations=1`. The spec does not list this parameter. Treat it as unofficial.
- Discover shows no other station or mix hub.

### Albums, Artists, Playlists

- Albums and Artists are grids from `GET /library/sections/{id}/all?type=9|8&sort=titleSort`.
- Playlists is a grid from `GET /playlists?playlistType=audio`. The spec has no section filter, so the grid lists every audio playlist.

### Album, artist and playlist pages

- The album page shows cover, title, artist, year, Play, Shuffle and the track list.
- Enter on a track plays the album from that track.
- The artist page shows an albums row and a Play all button.
- The playlist page shows its tracks and the same buttons as an album.

### Search

- The global Search screen shows artist, album and track results. The feature adds them through `hubTypes` in the registry.
- The Music tab has no Search tab.

### Main Home

- The main Home has no music rows.
- The main Home shows the chip.

### Play queue

- Every play calls `POST /playQueues` with `type=audio`. The source is `uri` (album, artist, track or station) or `playlistID`.
- `key` names the first item when the user starts from a track. `shuffle=1` starts a shuffled queue.
- The TV reads a window from `GET /playQueues/{id}?window=50`. It reads again when the current item is within 10 items of the window end.
- Each queue item has a `playQueueItemID`.
- Shuffle toggles with `PUT /playQueues/{id}/shuffle` and `/unshuffle`. The spec says shuffle works only for queues with no Up Next area. The app never adds to an Up Next area.
- Repeat-all: when the last item ends, the TV calls `PUT /playQueues/{id}/reset` and plays the first item. The `repeat` query parameter of `POST /playQueues` is not used. The spec defines it as window wraparound.
- Repeat-one: the TV replays the current track. It makes no server call.
- A station is a continuous queue. A station hides Shuffle and Repeat.
- Enter on an Up next row jumps to that item.
- The queue ID, user and server are stored on the TV for resume (see Chip).

### Playback

- The default is direct play: `server.url(Media[0].Part[0].key)`.
- When the TV cannot play the codec, the app asks the server for an MP3 or AAC transcode. The ticket for the spike names the endpoint.
- A browser uses `<audio>`. The TV uses audio-only AVPlay with no display rect and its own music codec list.
- Starting a video stops music.
- Music stops when the user leaves the app.
- The app does not block the screen saver.
- A playback error shows "Can't play on this device" and goes to the next item. When every item in a row fails, playback stops.

### Reports to the server

- The app sends `POST /:/timeline` with `ratingKey`, `state`, `time`, `duration` and `playQueueItemID`. It sends it on each state change and every 10 s.
- The app sends `PUT /:/scrobble` (`identifier=com.plexapp.plugins.library`, `key`) when a track has played to its end.
- The user sets a rating from a star button on now-playing. The app sends `PUT /:/rate` (`identifier`, `key`, `rating`). One star is 2, and five stars is 10.

### Now-playing (layout A)

- The cover is on the left, 600 px.
- The right side shows the title, "Artist · Album (year)" and "Playing from".
- Under it: the seek bar with times, then the buttons Previous, Play/Pause, Next, Shuffle, Repeat and Star.
- Up next shows 5 rows. ▼ from the buttons enters the list.
- The page has no codec badge.
- The background uses the cover's `UltraBlurColors` through `ui/backdrop.js`.
- Animations use only `transform` and `opacity`.

### Chip

- The chip is at the top right of every page: main Home, Music tab, album, artist, playlist and now-playing's parent pages.
- The chip shows "♪ title · artist", or ❚❚ when paused. It hides when nothing plays and no queue is stored.
- The chip takes focus on every page. Enter opens now-playing.
- After a relaunch, the chip shows the last queue's current track, paused. Enter reads `GET /playQueues/{id}` and resumes. When the server answers 404, the app clears the stored queue and hides the chip.

### Keys

- Play/Pause toggles music on every screen.
- FF and RW seek 10 s.
- `MediaTrackNext` and `MediaTrackPrevious` skip a track.
- The arrow keys apply at most once per frame, as in `input.js`.

## Screen sketches

These come from the prototype. They show layout, not final sizes.

Music tab, Discover:

```
Music    ( Discover )  Albums  Artists  Playlists          [♪ Elephant · The White Stripes]
Stations
[ Library ] [ Deep Cuts ] [ Time Travel ] [ Random Album ] ...
Recently Played Music
[ cover ] [ cover ] [ cover ] [ cover ] [ cover ] [ cover ]
 title     title     title
 Artist    Artist    Artist
Recently Added in Music
[ cover ] [ cover ] ...
 Smash     Perfecth
 Offspring · 1994
```

Album page:

```
                                                         [♪ chip]
[ cover  ]   1  Track one                                  3:41
[ 600 px ]   2  Track two                                  4:02
Title        3  Track three                                2:58
Artist · 2019
[ Play ] [ Shuffle ]
```

Now-playing:

```
                                                         [♪ chip]
[ cover  ]   Playing from Album
[ 600 px ]   Title
             Artist · Album (2019)
             [=====-----------]  1:12 / 3:41
             [Prev] [Pause] [Next] [Shuffle] [Repeat] [Star]
             Up next
             1  Track two
             2  Track three
```

## Tickets

Order: 1 first. 2 is independent. Each later ticket depends on the one before it unless it says otherwise.

| # | Ticket | Size | Depends on |
|---|---|---|---|
| 1 | TV spike on the NU7090 (below) | M | none |
| 2 | Main Home top bar: remove the server name and the Home item | S | none |
| 3 | Registry entries, square tile, Music tab with Albums and Artists grids | M | 2 |
| 4 | Play-queue session module and the audio player path | L | 1, 3 |
| 5 | Album, artist and playlist pages with play, and the Playlists tab | M | 4 |
| 6 | Now-playing, Up next and backdrop | M | 4 |
| 7 | Chip on every page, focus, and resume | M | 6 |
| 8 | Discover rows and the Stations row | S | 4 |
| 9 | Timeline, scrobble and ratings | M | 4, 6 |
| 10 | Transcode fallback | S | 1, 4 |
| 11 | Global Search music results | S | 3 |

### Ticket 1: TV spike

A human runs these on the NU7090. Record every response shape for the fake Plex.

- Audio-only AVPlay: MP3, AAC, FLAC, ALAC and OGG.
- `background-support="enable"`: does audio keep playing when the app is hidden?
- Does the screen saver or TV auto power-off stop audio?
- Which transcode endpoint the server accepts: `/audio/:/transcode/universal/start` or `/music/:/transcode/universal/start`. Record the profile it needs.
- Does `/:/timeline` for a track count a play with `playQueueItemID` set?
- `POST /playQueues` for an album, a playlist, a station and a shuffled album. Record the answer and the window size.
- A station on a server with no Plex Pass: does the queue fill, and does it refill near the end?
- How to tell a radio station from a Mix Builder in the `hub.music.stations` items.
- Shuffle and `reset` on a queue.
- How long a stored play queue stays valid after the app closes.
- The gap between two tracks, in ms.

## Tests

- Unit tests (`node:test`) for the session module with a fake server at the network boundary:
  - create a queue, play, and jump;
  - refill the window near its end;
  - shuffle on and off;
  - repeat-all calls `reset`; repeat-one makes no call;
  - a playback error skips; a run of errors stops;
  - resume with a stored queue and with a 404.
- Unit tests for the registry entries: art, title, subtitle with the year, routes.
- `test/imports.test.mjs` passes: no work at import time.
- A `ui-check` `music` scenario with play-queue fixtures. Checks: Music in the nav, Discover rows, Stations row, album opens, Play opens now-playing, Next, Shuffle, Back with the chip, chip on Home, chip opens now-playing.
- `check.sh` passes, and the release bundle holds no dev code.
- `__bench` on the TV for the Music tab and now-playing, before and after.

## Out of scope

- Gapless playback. AVPlay has no gapless call. Plan for a small gap.
- Mix Builders, Guest DJ, Sonic Sage and Aural Fixations.
- Radio that needs Plex Pass: track, album and artist radio, Sonically Similar, Sonic Adventure.
- Lyrics, equaliser, visualisers and downloads.
- Background play while `background-support` is `disable`.
- A screen-saver block.
- Music rows on the main Home.
- Audiobook features such as chapters.
- Music over photos. Photos are in `project/photos/scope.md`.

## Not verified

- The user's server returns no station hub from `GET /hubs/sections/{id}` as the prototype calls it, but Plexamp lists stations on the same server. The spec does not list `includeStations`. python-plexapi sends it by default.
- Whether stations play without Plex Pass when a third-party client creates the queue.
- Whether a station queue refills as the app plays.
- Whether `shuffle` on `POST /playQueues` and `PUT .../shuffle` work for a queue of a whole artist.
- Whether the server keeps a stored queue after the app closes.
