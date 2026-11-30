# 11: Similar albums

Status: resolved
Blocked by: 10
Spec: `project/music-artist-album/spec.md`
User stories: 50a–50c

## What to build

Show similar albums by other artists in the right column, below About this album. One `/library/sections/{id}/all?type=9&style={id}` call per album style, cached by style id for the session. Keep other artists only, rank by styles shared, and keep at most 2 albums per artist. Hide the block when the album has no styles. Each style call takes the first page of 100 albums (totals reach 542); rank within those pages only. List items carry no `Style`, so styles shared = the number of the album's style calls that return that album. Fixtures: `test/fixtures/music/artist-album/albums-style-*.json` for Abyss (26869) and 13 (25667). The tiles join the right-column focus order after the chips; OK opens the album page.

## Acceptance criteria

- [x] Albums by other artists show; albums by the same artist do not.
- [x] Ranking is by styles shared; no artist has more than 2 albums.
- [x] A style used twice (two albums, or a strip move back) is fetched once per session.
- [x] An album with no styles shows no Similar albums.
- [x] Focus order: review, chips, then similar tiles; Down from the last chip reaches the first tile.
- [x] A strip move reloads Similar albums for the new album; a late answer for the old album never shows.
- [x] Tests drive the screen through `onKey` or `inject`, with Plex faked at `fetch` and the fake DOM. Expected values come from the brief and the fixtures, not from the code.
- [x] Performance rules hold: animate only `transform` and `opacity`; pooled tiles; exact image sizes; flex with margins, no CSS grid, no `gap`; nothing in the outer 5%; body text at least 28 px.
- [x] `./scripts/dev.sh ./scripts/check.sh` passes.

## Answer

Merged from branch `worktree-agent-a072ea06809bea6ce` (bd40260). Ranking and tiles: `app/js/ui/similar-albums.js`; `Server.albumsWithStyle` caches the first page per section and style for the session and drops failed answers. Choices: at most 6 tiles (two rows of three, 112 px covers, a caption line for the focused tile); ties keep the order of the style answers. `check.sh` passes.
