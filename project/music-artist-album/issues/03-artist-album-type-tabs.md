# 03: Album type tabs

Status: resolved
Blocked by: 02
Spec: `project/music-artist-album/spec.md`
User stories: 12–17, 27–31, 41 (albums), 42

## What to build

Split the artist's albums into Albums, Singles and EPs, Live, Compilations and Other. Read the format and subformat tag ids from `/library/sections/{id}/format?type=9` and `/subformat?type=9`; never hard-code them. Run one call per id in parallel after the tag-id calls. The albums call runs once.

Rules: subformat wins over format (Live → Live; Compilation → Compilations; Demo, Soundtrack, Remix → Other); format Single or EP with no subformat → Singles and EPs; format Album or no format → Albums. Each album sits in exactly one tab. A tab with no albums is hidden.

This ticket owns the tab row: Left and Right change the tab at once, with no wrap at either end, and the focus order stays right when tabs are hidden. The row shows its first tabs at once and adds the album tabs when typing completes. Each album tab is a pooled grid of square tiles that scrolls. Only the visible tab's tiles request images.

## Acceptance criteria

- [x] Black Sabbath (100 albums) shows its albums split by type; no tab holds a 100-tile row; an album with no format is under Albums.
- [x] A subformat Live album is only under Live; a Demo, Soundtrack or Remix album is only under Other.
- [x] Singles and EP albums with no subformat are under Singles and EPs.
- [x] An album type tab with no albums is hidden. Focus order and Left/Right still work with tabs hidden.
- [x] Left and Right on the tab row change the tab at once; the first Left and last Right do nothing.
- [x] OK on an album tile opens its album page.
- [x] Only the visible tab's tiles request images.
- [x] The tab ids come from the tag-id calls (the test fake gives ids that differ from any default).
- [x] Tests drive the screen through `onKey` or `inject`, with Plex faked at `fetch` and the fake DOM. Expected values come from the brief and the fixtures, not from the code.
- [x] Performance rules hold: animate only `transform` and `opacity`; pooled tiles; exact image sizes; flex with margins, no CSS grid, no `gap`; nothing in the outer 5%; body text at least 28 px.
- [x] `./scripts/dev.sh ./scripts/check.sh` passes.

## Answer

Merged from branch `worktree-agent-abf92fce19ce21845` (efd4230). Typing is in `app/js/music/album-types.js`. Choices: no call for format Album (those albums land in Albums by default), so 7 calls run (Single, EP and every subformat). An album with two subformats goes Live, then Compilations, then Other (Black Sabbath "The End (EP)" is Live and Compilation). A subformat not named in the spec goes to Other. One grid is refilled per tab, so only the visible tab loads images. `check.sh` passes after one lint fix.
