# Music fixtures

## Real responses (ticket 01)

Recorded from a Plex Media Server 1.43.5 with no Plex Pass. `project/music/probe.md` has the table of calls. Every file is scrubbed: no token, no server address, no machine ID, no user name. Library UUIDs are zeroed and file paths are cut to `/music/<file name>`.

Each file is the body of one response. `Metadata`, `Directory` and `Hub` arrays are cut to a few entries; `size`, `totalSize` and `playQueueTotalCount` are the real values, so they do not match the cut arrays. Files that hold `status`, `contentType` and `body` are responses that are not JSON (an empty body, an HTML error). `transcode-start.m3u8` is the HLS playlist the server sent.

| File | Call |
|---|---|
| `library-sections.json` | `GET /library/sections`, cut to the `artist` sections (Music and an audiobook library: same type, both hidden from Home) |
| `library-albums.json` | `GET /library/sections/5/all?type=9&sort=titleSort` with `X-Plex-Container-Size: 3` |
| `library-artists.json` | `GET /library/sections/5/all?type=8&sort=titleSort` with `X-Plex-Container-Size: 3` |
| `hubs-home.json` | `GET /hubs?count=3`, cut to the movie and music Home hubs (the music hub is empty) |
| `hubs-section.json` | `GET /hubs/sections/5?count=6` without `includeStations` |
| `hubs-section-include-stations.json` | `GET /hubs/sections/5?count=6&includeStations=1`, cut to the stations hub and one album hub |
| `artist-include-stations.json` | `GET /library/metadata/{artist}?includeStations=1` (the `Stations` tag) |
| `play-queue-album.json` | `POST /playQueues` `type=audio` `uri=server://{machine}/com.plexapp.plugins.library/library/metadata/{album}` |
| `play-queue-artist.json` | same, with an artist `uri` (130 tracks, 21 items returned) |
| `play-queue-album-from-track.json` | same with `key=/library/metadata/{track}`: `playQueueSelectedItemOffset` is 3 |
| `play-queue-album-shuffled.json` | same with `shuffle=1` |
| `play-queue-artist-shuffled.json` | artist `uri` with `shuffle=1` (117 items: duplicates dropped) |
| `play-queue-playlist.json` | `POST /playQueues` `type=audio` `playlistID={id}` |
| `play-queue-station.json` | `POST /playQueues` with `uri` = a station key from the stations hub, `continuous=1` |
| `play-queue-station-artist-radio.json` | same, with the key from the artist `Stations` tag |
| `play-queue-window-near-end.json` | `GET /playQueues/{id}?window=50&center={item 120 of 130}` |
| `play-queue-window-after-only.json` | same with `includeBefore=0` |
| `play-queue-shuffle.json`, `play-queue-unshuffle.json` | `PUT /playQueues/{id}/shuffle` and `/unshuffle` on the artist queue |
| `play-queue-reset.json` | `PUT /playQueues/{id}/reset`: empty window, stale selected item |
| `play-queue-after-reset.json` | `GET /playQueues/{id}` after the reset: the first item is selected |
| `play-queue-station-refilled.json` | `GET /playQueues/{id}?window=100` on a station queue after the selected item moved to the end of the filled part |
| `play-queue-gone.json` | `GET /playQueues/{id}` for a queue the server no longer has |
| `timeline-ignored.json` | `POST /:/timeline` below the play threshold |
| `timeline-counted.json` | `POST /:/timeline` at 91 % of the track: the play counts |
| `timeline-station.json` | `POST /:/timeline` on a station item that was already played |
| `scrobble.json` | `PUT /:/scrobble` (empty body) |
| `rate.json` | `PUT /:/rate` (empty body) |
| `transcode-decision-no-profile.json` | `GET /audio/:/transcode/universal/decision` with no client profile |
| `transcode-decision-ok.json` | same, with the `musicProfile` transcode target in `X-Plex-Client-Profile-Extra` |
| `transcode-start.m3u8` | `GET /audio/:/transcode/universal/start.m3u8` after the decision |

## Invented (tickets 04 and 05)

Invented ids and names. The Music screen tests and `tools/ui-check.mjs` assert on these names, so the files stay. The probe corrected two things: no `leafCount` on albums and no `childCount` on artists (the server sends neither in a section list), and the station hub shape in `section-hubs.json`. The real captures above are the ones to copy shapes from.

- `sections.json`: `GET /library/sections` with one section of type `artist`.
- `albums.json`: `GET /library/sections/{id}/all?type=9&sort=titleSort`.
- `artists.json`: `GET /library/sections/{id}/all?type=8&sort=titleSort`.
- `hubs.json`: `GET /hubs` with an album hub. The main Home must not show it. A real server returns an empty `home.music.recent` hub here.
- `section-hubs.json`: `GET /hubs/sections/{id}`: six hubs in server order. Recently Added, Recently Played and Popular show in Discover. A station hub, a mix hub (`hub.music.mixes`: not seen on a real server) and an empty hub are dropped.
