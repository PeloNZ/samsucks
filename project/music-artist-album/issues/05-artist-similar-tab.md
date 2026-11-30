# 05: Similar tab

Status: resolved
Blocked by: 03
Spec: `project/music-artist-album/spec.md`
User stories: 32–34

## What to build

Add the Similar tab. Library similar artists (`/library/metadata/{a}/similar`) show as tiles; OK opens the artist page. Names in the detail's `Similar[]` that are not in the library show as plain text under the tiles, with no focus. The tab is hidden when there are no library similar artists and no `Similar[]` names.

## Acceptance criteria

- [x] Library similar artists show as tiles; OK on a tile opens that artist page.
- [x] `Similar[]` names not in the library show as plain text under the tiles and take no focus.
- [x] AGONICA shows no Similar tab, and the focus order across tabs and content stays correct.
- [x] Chelsea Wolfe (no library similar artists, 30 `Similar[]` names, no station) shows a Similar tab with names only and no tiles; Down from that tab moves nothing; Radio is hidden.
- [x] Tiles use the pooled grid and request images at the exact size, only when the tab is visible.
- [x] Tests drive the screen through `onKey` or `inject`, with Plex faked at `fetch` and the fake DOM. Expected values come from the brief and the fixtures, not from the code.
- [x] Performance rules hold: animate only `transform` and `opacity`; pooled tiles; exact image sizes; flex with margins, no CSS grid, no `gap`; nothing in the outer 5%; body text at least 28 px.
- [x] `./scripts/dev.sh ./scripts/check.sh` passes.

## Answer

Merged from branch `worktree-agent-a6301a5e65ef43a0c` (696fd41). `app/js/music/similar.js` and `Server.similarArtists()`. The tab row is built from groups (`setGroup`: albums, similar, about); Similar and About show as soon as their data lands, and the album tabs are inserted before them when typing completes. Names not in the library are clamped to 3 lines under tiles, 11 with no tiles. The name compare is `app/js/util/names.js`, shared with the album credit (ticket 12). `check.sh` passes.
