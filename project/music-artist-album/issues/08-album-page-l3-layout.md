# 08: Album page L3 layout, focus on track 1

Status: resolved
Blocked by: 01
Spec: `project/music-artist-album/spec.md`
User stories: 44, 48, 49; spec "Layout and focus" (playlist page unchanged)

## What to build

Prefactor, then build. Give the album page its own layout, separate from the track page the playlist page uses. The playlist page keeps its current behaviour and its tests pass unchanged.

Album layout L3: Play and Shuffle, tracks on the left, an empty right column (tickets 10 and 11 fill it). Focus opens on track 1. Up from track 1 goes to Play and Shuffle; Down from them goes to track 1; Up from Play and Shuffle returns false (chip) until ticket 09 adds the strip. Track numbers show as the server gives them, gaps included. Update **Album page** in `GLOSSARY.md`.

## Acceptance criteria

- [x] The album page opens with focus on track 1; OK plays track 1.
- [x] Up from track 1 reaches Play and Shuffle; Down returns to track 1; Up from Play and Shuffle returns false.
- [x] Play and Shuffle play the whole album (keep the queue URI assertions).
- [x] Track numbers match the server's `index` values, gaps included; multi-disc numbering still works.
- [x] The track list is pooled and scrolls with `transform`.
- [x] `test/playlist-screen.test.mjs` passes without change.
- [x] `test/album-screen.test.mjs` asserts the new focus and layout; it keeps the parts that still hold.
- [x] `GLOSSARY.md` has the new **Album page** description.
- [x] Tests drive the screen through `onKey` or `inject`, with Plex faked at `fetch` and the fake DOM. Expected values come from the brief and the fixtures, not from the code.
- [x] Performance rules hold: animate only `transform` and `opacity`; pooled tiles; exact image sizes; flex with margins, no CSS grid, no `gap`; nothing in the outer 5%; body text at least 28 px.
- [x] `./scripts/dev.sh ./scripts/check.sh` passes.

## Answer

Merged from branch `worktree-agent-a4424d6bc36de6eac` (5a31b7a). The album page is its own screen (`AlbumScreen`, `app/js/screens/album.js`); the playlist page is `app/js/screens/playlist.js`. Both use the shared `ui/track-head.js` and `ui/track-list.js` (split during the code review fixes). Layout: 600 px cover, 600 px tracks, a 400 px right column at x=1424. `check.sh` passes.
