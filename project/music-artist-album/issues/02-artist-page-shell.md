# 02: Artist page shell: hero, Play, Shuffle, Radio, tab row

Status: resolved
Blocked by: 01
Spec: `project/music-artist-album/spec.md`
User stories: 1–11, 13 (hero to tabs), 15, 41 (shell), 43

## What to build

Replace the artist page. The hero shows the photo, name, genre and country (when the server has them), Play, Shuffle and Radio. The page background uses `UltraBlurColors` through `useAmbience`. Focus opens on Play. A tab row sits under the hero with one plain "Albums" tab that shows every album in a pooled, scrolling grid, so the page stays usable until ticket 03 types the albums.

The shell draws at once from the item passed in. Each part loads on its own, shows a loader when it takes 100 ms or more, and fades in. Radio shows only when the detail has a station; it plays the station key with `POST /playQueues` as a station through the music session.

Focus zones: hero buttons, tabs, content. Arrows move to the nearest item; no wrap. Up from the hero returns false so the router gives the chip focus. Back leaves the screen from any zone and does not scroll to the top first; record this product choice in this ticket's comments. Add **Artist page** to `GLOSSARY.md`.

## Acceptance criteria

- [x] Focus opens on Play; OK plays the artist through `playMusic` (keep the play queue URI assertion).
- [x] Shuffle plays the artist shuffled.
- [x] Radio shows when the detail has a station and plays it as a station; with no station there is no Radio button and the focus order has no gap.
- [x] Name and photo (at the exact on-screen size) show before any call returns; genre and country show when the detail returns them.
- [x] The page background takes its colours from the artist's `UltraBlurColors`; when the artist has none (AGONICA), from its first album's `UltraBlurColors`.
- [x] Down from the hero buttons reaches the tab row; Down from the tab reaches the content; Up from the hero returns false (chip).
- [x] Back leaves the screen from the hero, the tabs and the content. The no-scroll-to-top choice is recorded in the ticket comments.
- [x] A part that takes 100 ms or more shows a loader; each part fades in with `opacity` only.
- [x] The Albums grid is pooled, scrolls with `transform`, creates no DOM while scrolling, and OK on a tile opens the album page.
- [x] `test/artist-screen.test.mjs` asserts the new page. It drops the "Play all" label, the single `/children` call and the albums row, and keeps the photo size, Up to the chip and the play queue URI.
- [x] `GLOSSARY.md` has **Artist page**.
- [x] Tests drive the screen through `onKey` or `inject`, with Plex faked at `fetch` and the fake DOM. Expected values come from the brief and the fixtures, not from the code.
- [x] Performance rules hold: animate only `transform` and `opacity`; pooled tiles; exact image sizes; flex with margins, no CSS grid, no `gap`; nothing in the outer 5%; body text at least 28 px.
- [x] `./scripts/dev.sh ./scripts/check.sh` passes.

## Comments

- Product choice: Back leaves the artist page from the hero, the tabs and the content. It does not scroll the content to the top first. The screen leaves `back` unhandled, so the router pops it.
- The Albums tab lists albums in the server's title order (the default `sort=titleSort` of `Server.items`). Ticket 03 types the albums.
- The albums call needs the section id. It comes from the item when the item has `librarySectionID`, else from the detail call, so the albums load after the detail.
- `./scripts/dev.sh ./scripts/check.sh` could not run in the agent sandbox (Docker). Only the unit tests and `node --check` ran.

## Answer

Merged from branch `worktree-agent-aa3e51ff85d7f3eab` (65e4959). The shell, loader (`app/js/ui/part.js`), Albums grid, Radio and ambience are in `app/js/screens/artist.js`; `Server` gained the artist detail and albums calls. `check.sh` passes on the integration branch after Biome fixes to the test file. Follow-up: `artistAlbums` caps at 500 albums.
