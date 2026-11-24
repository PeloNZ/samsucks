# 14: Playlists tab and playlist page

Status: ready-for-agent
Blocked by: 06

## What to build

The Music tab gets a fourth tab, Playlists. It shows a grid of audio playlists. Enter on a playlist opens the playlist page with its tracks, Play and Shuffle.

- The grid comes from `GET /playlists?playlistType=audio`. The spec has no section filter, so the grid lists every audio playlist.
- The playlist page shows its tracks and the same buttons as an album page.
- Play and Shuffle call `POST /playQueues` with `playlistID`.
- The tab order is Discover, Albums, Artists, Playlists.

Spec: `project/music/spec.md` (Albums, Artists, Playlists; Album, artist and playlist pages).

## Acceptance criteria

- [ ] Tests are written and seen failing first with the ticket 01 fixtures: the playlist list request, and the queue request with `playlistID`.
- [ ] Playlists is the fourth tab.
- [ ] Enter on a playlist opens its page; Enter on a track plays the playlist from that track.
- [ ] Shuffle starts a shuffled queue.
- [ ] The `music` ui-check scenario checks: Playlists tab, playlist opens, Play starts a track.
- [ ] Every new web API and CSS feature works in Chromium 56.
- [ ] `tsc -p jsconfig.json` has zero errors; `./scripts/dev.sh ./scripts/check.sh` passes.
