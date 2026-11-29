# 21: Sort and filter on the Albums and Artists tabs

Status: resolved
Blocked by: 04, library-module 05 (`project/library-module/issues/05-panel-draft-and-filter-lists.md`)

## What to build

The Albums and Artists tabs get the same sort, direction, filter and jump controls as a Movies or TV library. The Music screen uses `createLibrary` (`app/js/library.js`, from the library-module work). It does not copy code from `screens/library.js`.

- Keys are the same as a Movies or TV library: yellow cycles the sort, green flips the direction, blue opens the filter panel, CH▲/CH▼ jump by letter (A–Z ascending) or by page. The hint line shows the keys.
- Each grid tab has its own sorts, filters and saved view. A change on Albums does not change Artists. Discover has no sort or filter.
- The saved view is per Home user, server, section and tab. It survives a relaunch, as in a Movies library.
- The count updates with the filters. An empty result shows the empty state with "Clear filters".
- No unwatched or unplayed flag. Music filters are value filters only.

### Step 1: pick the lists on the user's server

Call `GET /library/sections/{id}/sorts?type=9`, `…/sorts?type=8`, `…/filters?type=9` and `…/filters?type=8` on the user's server (use the `plex-api` skill). Also call one filter value list per tab (for example `…/genre?type=9`). Save each answer as a fixture in `test/fixtures/music/`, with no token, server URL, user name or play history. Record the answers in `project/music/probe.md`.

Then declare a fixed list in `app/js/features/music.js`, as `movies-tv.js` does. Start from this list and change it to match the server:

| Tab | Sorts (natural direction) | Filters |
|---|---|---|
| Albums | A–Z `titleSort` (asc), Artist `artist.titleSort` (asc), Year `year` (desc), Recently added `addedAt` (desc), Recently played `lastViewedAt` (desc), Most played `viewCount` (desc), Rating `userRating` (desc) | Genre, Style, Mood, Decade |
| Artists | A–Z `titleSort` (asc), Recently added `addedAt` (desc), Recently played `lastViewedAt` (desc), Most played `viewCount` (desc) | Genre, Style, Mood, Country |

Drop a sort or filter that the server does not list for that type.

### Registry shape

A section entry now holds one set of sorts and filters. Music needs one set per tab (item type). Add a per-type form to the section entry (for example `views: { 9: { sorts, filters }, 8: { sorts, filters } }`) and pass the tab's set to `createLibrary`. The registry clash check covers the new keys. Movies and TV keep their current shape and behaviour.

`server.filterValues` must send the tab's `type`, so a genre list for Albums holds album genres. Its JSDoc lists only `genre`, `contentRating` and `collection`; extend it.

Spec: `project/music/spec.md` (Albums, Artists). Update its line "Albums and Artists are grids from `…&sort=titleSort`" to name the saved view.

## Acceptance criteria

- [x] Step 1 fixtures exist and `probe.md` records the sorts and filters the server lists for types 9 and 8.
- [x] Tests are written and seen failing first, through `createLibrary` with a fake server and an in-memory store, no DOM: Albums and Artists start on A–Z ascending; a sort, direction or filter change on one tab does not change the other; each tab restores its own saved view; the items request sends `type` and the tab's sort and filters; a filter value list request sends `type`.
- [x] A registry test: a music section offers different sorts per item type; Movies and TV entries are unchanged.
- [x] Screen test: yellow, green and blue do nothing on Discover; on Albums and Artists they act and the hint line shows them; no new DOM nodes on reload or panel moves.
- [x] CH▲/CH▼ jump by letter on A–Z ascending with no filter, and by page otherwise.
- [x] The `music` ui-check scenario checks: sort on Albums, a genre filter on Albums, the count changes, Artists keeps A–Z.
- [x] Existing Movies and TV library tests pass unchanged.
- [x] `GLOSSARY.md` has entries for new terms.
- [x] Every new web API and CSS feature works in Chromium 56.
- [x] `tsc -p jsconfig.json` has zero errors; `./scripts/dev.sh ./scripts/check.sh` passes.

## Answer

The Albums and Artists tabs sort, filter and jump like a Movies or TV library, each with its own saved view.

Step 1 (2026-11-29): the server's lists were read through the app's dev build in Chrome (LAN access, GET only; no token in the session). Fixtures `test/fixtures/music/library-sorts-*.json`, `library-filters-*.json`, `library-genre-*.json` and `library-decade-albums.json`; the results are in `probe.md` ("Sorts and filters"). Changes from the starting table: albums have no `year` sort, so Year became Release date (`originallyAvailableAt`); the Artist sort is the server's compound key `artist.titleSort,album.titleSort,album.index,album.id,album.originallyAvailableAt`, whose descending form (`descKey`) puts `:desc` after the artist. Every filter in the table exists on both types.

- `app/js/features/music.js`: the `artist` section entry has `views: { 9: { sorts, filters }, 8: { sorts, filters } }`. Albums: A–Z, Artist, Release date, Recently added, Recently played, Most played, Rating; Genre, Style, Mood, Decade. Artists: A–Z, Recently added, Recently played, Most played; Genre, Style, Mood, Country. All filters are value filters.
- Registry: `SectionEntry.views` is documented; the clash check covers each view's sort keys and filter ids. `SortEntry.descKey` is new, and `viewParams` sends it for the descending order. Movies and TV are unchanged.
- `Server.filterValues(sectionId, filterId, type)` sends `type`; `createLibrary` passes its item type, so the Albums genre list holds album genres.
- `screens/music.js`: one `createLibrary` per library tab, made when the screen opens, kept for its life. Store key `lib.{user}.{server}.{section}.{type}`, which sign-out removes with the other `lib.` keys. Yellow, green and blue act on Albums and Artists (from the tab bar or the grid) and do nothing on Discover and Playlists. CH jumps by letter on A–Z ascending with no filter (`firstCharacters` with the tab's type), else by page. The hint line, the count, the sort and filter labels, the empty state with "Clear filters" and the filter panel come from `ui/library-parts.js`, which the Movies/TV library screen now uses too; nothing is copied from `screens/library.js`. Playlists keeps its own loader.
- While the chip shows, the Music header ends left of it.
- `GLOSSARY.md`: Library, and the Library view and Music tab entries; `spec.md` names the Albums and Artists libraries.

Tests: `test/music-screen.test.mjs` (keys and hint on Discover and Albums; Artists keeps A–Z; each tab restores its view; value lists with type 9; CH by letter; no new DOM node on reload or panel moves); `test/library-module.test.mjs` (value lists carry the item type); `test/registry.test.mjs` (per-type views and their clash check); `test/music.test.mjs` (the music views; Movies has none); `test/library-view.test.mjs` (`descKey`); `test/server.test.mjs` (`filterValues` with `type`). One Music test changed: yellow on the Albums tab bar now acts. Existing Movies and TV library tests pass unchanged. ui-check `music`: sort on Albums, a genre filter on Albums, the count changes, Artists keeps A–Z; ui-check `library` passes. check.sh and tsc pass.

Chrome check (2026-11-29, the user's server): yellow sorted the 1394 albums by artist; blue showed Genre, Style, Mood and Decade; the genre "Alt. Rock" left 2 albums, and the header read "Artist ▲ Alt. Rock". The test's saved views were removed from that browser afterwards.

Review fixes: the Movies/TV focus line fills when the focused item's page lands late, unless a CH letter shows (the earlier "page 0 only" rule left it blank); the Music focus line drops a CH letter when the view changes; in the Music header the count stays at the right end and a long filter label is cut with an ellipsis; the ui-check waits for the value lists to land before it presses Left.

