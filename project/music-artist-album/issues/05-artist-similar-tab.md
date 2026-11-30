# 05: Similar tab

Status: ready-for-agent
Blocked by: 03
Spec: `project/music-artist-album/spec.md`
User stories: 32–34

## What to build

Add the Similar tab. Library similar artists (`/library/metadata/{a}/similar`) show as tiles; OK opens the artist page. Names in the detail's `Similar[]` that are not in the library show as plain text under the tiles, with no focus. The tab is hidden when there are no library similar artists and no `Similar[]` names.

## Acceptance criteria

- [ ] Library similar artists show as tiles; OK on a tile opens that artist page.
- [ ] `Similar[]` names not in the library show as plain text under the tiles and take no focus.
- [ ] AGONICA shows no Similar tab, and the focus order across tabs and content stays correct.
- [ ] Chelsea Wolfe (no library similar artists, 30 `Similar[]` names, no station) shows a Similar tab with names only and no tiles; Down from that tab moves nothing; Radio is hidden.
- [ ] Tiles use the pooled grid and request images at the exact size, only when the tab is visible.
- [ ] Tests drive the screen through `onKey` or `inject`, with Plex faked at `fetch` and the fake DOM. Expected values come from the brief and the fixtures, not from the code.
- [ ] Performance rules hold: animate only `transform` and `opacity`; pooled tiles; exact image sizes; flex with margins, no CSS grid, no `gap`; nothing in the outer 5%; body text at least 28 px.
- [ ] `./scripts/dev.sh ./scripts/check.sh` passes.
