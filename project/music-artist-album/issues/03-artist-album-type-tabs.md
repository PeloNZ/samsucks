# 03: Album type tabs

Status: ready-for-agent
Blocked by: 02
Spec: `project/music-artist-album/spec.md`
User stories: 12–17, 27–31, 41 (albums), 42

## What to build

Split the artist's albums into Albums, Singles and EPs, Live, Compilations and Other. Read the format and subformat tag ids from `/library/sections/{id}/format?type=9` and `/subformat?type=9`; never hard-code them. Run one call per id in parallel after the tag-id calls. The albums call runs once.

Rules: subformat wins over format (Live → Live; Compilation → Compilations; Demo, Soundtrack, Remix → Other); format Single or EP with no subformat → Singles and EPs; format Album or no format → Albums. Each album sits in exactly one tab. A tab with no albums is hidden.

This ticket owns the tab row: Left and Right change the tab at once, with no wrap at either end, and the focus order stays right when tabs are hidden. The row shows its first tabs at once and adds the album tabs when typing completes. Each album tab is a pooled grid of square tiles that scrolls. Only the visible tab's tiles request images.

## Acceptance criteria

- [ ] Black Sabbath (100 albums) shows its albums split by type; no tab holds a 100-tile row; an album with no format is under Albums.
- [ ] A subformat Live album is only under Live; a Demo, Soundtrack or Remix album is only under Other.
- [ ] Singles and EP albums with no subformat are under Singles and EPs.
- [ ] An album type tab with no albums is hidden. Focus order and Left/Right still work with tabs hidden.
- [ ] Left and Right on the tab row change the tab at once; the first Left and last Right do nothing.
- [ ] OK on an album tile opens its album page.
- [ ] Only the visible tab's tiles request images.
- [ ] The tab ids come from the tag-id calls (the test fake gives ids that differ from any default).
- [ ] Tests drive the screen through `onKey` or `inject`, with Plex faked at `fetch` and the fake DOM. Expected values come from the brief and the fixtures, not from the code.
- [ ] Performance rules hold: animate only `transform` and `opacity`; pooled tiles; exact image sizes; flex with margins, no CSS grid, no `gap`; nothing in the outer 5%; body text at least 28 px.
- [ ] `./scripts/dev.sh ./scripts/check.sh` passes.
