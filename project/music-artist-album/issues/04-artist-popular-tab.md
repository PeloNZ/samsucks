# 04: Popular tab

Status: resolved
Blocked by: 03
Spec: `project/music-artist-album/spec.md`
User stories: 18–26, 41 (Most played), 42 (Popular)

## What to build

Add the Popular tab, first in the row. It has no heading; each list inside has a small label. Order: Popular tracks, Most played, latest release card.

Popular tracks come from the popular-tracks call (first page, about 20). Most played comes from the most-played call (about 100 rows, no `group`); the client keeps the first track of each title and shows the play count on each row. The latest release card is the newest album of any type by `originallyAvailableAt`, then `year`; OK opens its album page. With no popular tracks, Most played comes first. The tab is hidden when there are no popular tracks, no plays and no latest release.

A track row is one line, 84 px high: title left; album and year right-aligned; the album cut with an ellipsis. No track number, popularity bar or duration. OK plays the track through `playMusic` with the track as the start item.

## Acceptance criteria

- [x] Down, Down, OK from the page start plays the top popular track (queue URI has the track as start item).
- [x] Smashing Pumpkins: a row shows title left and album and year right; a long album name is cut with an ellipsis; the row is one line and 84 px high.
- [x] Most played lists each title once, with its play count, when a song is on several albums.
- [x] The latest release card shows the newest album by `originallyAvailableAt`, then `year`; OK opens its page.
- [x] AGONICA (no popular tracks): Most played is first and keeps its label; there is no bio, tag, popular or similar content, and the page still shows albums.
- [x] The Popular tab is hidden when all three parts are empty; the focus order still works.
- [x] Lists scroll with `transform` and use the pool.
- [x] Tests drive the screen through `onKey` or `inject`, with Plex faked at `fetch` and the fake DOM. Expected values come from the brief and the fixtures, not from the code.
- [x] Performance rules hold: animate only `transform` and `opacity`; pooled tiles; exact image sizes; flex with margins, no CSS grid, no `gap`; nothing in the outer 5%; body text at least 28 px.
- [x] `./scripts/dev.sh ./scripts/check.sh` passes.

## Answer

Merged from branch `worktree-agent-a6724865993e3b999` (6936c9a). Popular is first in the tab row and shows before typing completes. Track rows use a pool of 9 and scroll with `transform`. Choices: OK on a track plays an artist queue that starts at that track (`{kind:'artist', item, track}`). The latest release card shows whenever the artist has albums, so every artist with albums has a Popular tab; a small "Latest release" label sits above it. Tests: `test/artist-popular.test.mjs`. `check.sh` passes after one lint fix.
