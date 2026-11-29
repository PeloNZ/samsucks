# 19: Global Search music results

Status: resolved
Blocked by: 06, 13

## What to build

The global Search screen shows artist, album and track results. Enter on an artist or album opens its page. Enter on a track plays it. The Music tab has no Search tab (Q13).

- The music feature adds the three result types through `hubTypes` on the registry. `plex/server.js` does not hold a list of music types.
- Result rows use the square tile for albums and artists.
- A track result calls `POST /playQueues` with the track `uri`.

Spec: `project/music/spec.md` (Search, decision Q13).

## Acceptance criteria

- [x] Tests are written and seen failing first: the registry exposes the three hub types; a search fixture with music hubs yields the three rows.
- [x] Artist and album results open their pages; a track result plays.
- [x] A search with no music hit shows no music row.
- [x] The Music tab has no Search tab.
- [x] The `music` ui-check scenario checks: a search returns an album, the album opens.
- [x] Every new web API and CSS feature works in Chromium 56.
- [x] `tsc -p jsconfig.json` has zero errors; `./scripts/dev.sh ./scripts/check.sh` passes.

## Answer

Global Search shows artist, album and track results as rows of square tiles. Enter on an artist or album opens its page; Enter on a track plays it.

- The music feature declares the three hub types as `searchHubTypes`, not `hubTypes`. The registry used `hubTypes` for both the main Home and Search, and the main Home shows no music (Q15). So the registry has `acceptsSearchHub` (`hubTypes` plus `searchHubTypes`, with the same clash check), and `Server.search` uses it. `plex/server.js` holds no music type list. This differs from the ticket's wording ("through `hubTypes`") for that reason.
- Rows take their tile kind from the hub type's `rowKind` (square for music). A `mixed` search hub would show music items in poster tiles; no real search answer seen so far held one.
- A one-track queue shows no "Playing from" on now-playing.
- A track result's Enter is a now-playing route with `kind: 'track'`. `nav.js` accepts `track` as a queue kind, and the session makes the queue from the track's `uri`.
- Search is a chip page now (ticket 11). Up from its input goes to the chip, and the search bar ends left of the chip while it shows. The input hint reads "Search movies, shows and music". The Music tab has no Search tab.

Tests: `test/music.test.mjs` (Search accepts the three types, Home does not), `test/server.test.mjs` (a search keeps artist, album and track hubs and drops a mood hub; no music hit keeps no music hub), `test/nav-music.test.mjs` (a track plays from its uri) and `test/search-screen.test.mjs` (Up, hint). "No music hit" passed when first written, because `keepHubs` already drops empty hubs. One server test now uses `mood` as its undeclared type, since `artist` is declared for Search. ui-check `music`: a search returns an album row of square tiles, and the album opens. check.sh and tsc pass.

Chrome check (2026-11-29, the user's server):
- The live `/hubs/search` hub types are `artist`, `album` and `track`; the fixture `test/fixtures/music/search-hubs.json` was built from the spec shape, and these values match it.
- "offspring" showed an Artists row and an Albums row, and the album opened.
- "feelings" showed a Tracks row. Enter played the track from a one-track queue made from its `uri`, which the probe had not tried.
