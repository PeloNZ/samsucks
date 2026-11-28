# 14: Playlists tab and playlist page

Status: resolved
Blocked by: 06

## What to build

The Music tab gets a fourth tab, Playlists. It shows a grid of audio playlists. Enter on a playlist opens the playlist page with its tracks, Play and Shuffle.

- The grid comes from `GET /playlists?playlistType=audio`. The spec has no section filter, so the grid lists every audio playlist.
- The playlist page shows its tracks and the same buttons as an album page.
- Play and Shuffle call `POST /playQueues` with `playlistID`.
- The tab order is Discover, Albums, Artists, Playlists.

Spec: `project/music/spec.md` (Albums, Artists, Playlists; Album, artist and playlist pages).

## Acceptance criteria

- [x] Tests are written and seen failing first with the ticket 01 fixtures: the playlist list request, and the queue request with `playlistID`.
- [x] Playlists is the fourth tab.
- [x] Enter on a playlist opens its page; Enter on a track plays the playlist from that track.
- [x] Shuffle starts a shuffled queue.
- [x] The `music` ui-check scenario checks: Playlists tab, playlist opens, Play starts a track.
- [x] Every new web API and CSS feature works in Chromium 56.
- [x] `tsc -p jsconfig.json` has zero errors; `./scripts/dev.sh ./scripts/check.sh` passes.

## Answer

The Music tab has a fourth tab, Playlists: a grid from `GET /playlists?playlistType=audio` (140 per page, every audio playlist), with `composite` covers and "N tracks" subtitles. Enter opens the playlist page. `AlbumScreen` and `PlaylistScreen` are two sources for one `TrackPage` in `screens/album.js`. The playlist page numbers rows by place, shows each track's artist, reads tracks from `GET /playlists/{id}/items`, and has the album page's Play, Shuffle and track-Enter behaviour. `music.play` with a playlist source sends `POST /playQueues` with `playlistID` and no `uri`.

Checks: unit tests, check.sh, tsc and `node tools/ui-check.mjs music` pass. No playlist-list fixture exists, so the tests build the list answer inline.

Follow-ups:
- Stations (ticket 15): station items also have `type: 'playlist'`, so they would open the playlist page. The open route must branch on `radio`.

Review fixes (`023bae0`): a playlist page marks a track as playing only when the queue comes from that playlist. A track listed twice in one playlist still marks both rows: queue items carry no per-row id. Play, Shuffle and track Enter open now-playing through `playMusic`.
