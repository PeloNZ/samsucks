# 21: Sort and filter on the Albums and Artists tabs

Status: ready-for-agent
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

- [ ] Step 1 fixtures exist and `probe.md` records the sorts and filters the server lists for types 9 and 8.
- [ ] Tests are written and seen failing first, through `createLibrary` with a fake server and an in-memory store, no DOM: Albums and Artists start on A–Z ascending; a sort, direction or filter change on one tab does not change the other; each tab restores its own saved view; the items request sends `type` and the tab's sort and filters; a filter value list request sends `type`.
- [ ] A registry test: a music section offers different sorts per item type; Movies and TV entries are unchanged.
- [ ] Screen test: yellow, green and blue do nothing on Discover; on Albums and Artists they act and the hint line shows them; no new DOM nodes on reload or panel moves.
- [ ] CH▲/CH▼ jump by letter on A–Z ascending with no filter, and by page otherwise.
- [ ] The `music` ui-check scenario checks: sort on Albums, a genre filter on Albums, the count changes, Artists keeps A–Z.
- [ ] Existing Movies and TV library tests pass unchanged.
- [ ] `GLOSSARY.md` has entries for new terms.
- [ ] Every new web API and CSS feature works in Chromium 56.
- [ ] `tsc -p jsconfig.json` has zero errors; `./scripts/dev.sh ./scripts/check.sh` passes.
