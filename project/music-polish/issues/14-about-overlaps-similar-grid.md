# 14: Similar albums beside About this album

Status: resolved
Blocked by: None
Spec: `project/music-polish/spec.md`
Found by: ticket 12 TV check

## What happens

On the NU7090, *Around the Fur*: the right column (`.album-side`) is taller than the page. The bio box ends at y 681, the facts (Critic rating, Label, Released) run to y 837 and the genre chips to y 1225. `album.js` places the Similar albums grid at `PAGE_H` and scrolls the page by a fixed `-PAGE_H`, so the grid's first row sits over the lower part of the column. When focus moves down into the grid, the facts and chips show under or beside the grid tiles.

## What to build

Similar albums moves into the left part of the page, under the cover and the track list (x 96–1376 on the NU7090). The right column (About this album: bio, facts, genre chips) continues down beside the grid, so nothing overlaps and the column can show its whole height. This replaces the full-width grid from ticket 07.

- The grid keeps the Albums library grid tile kind and size (240 px). At 296 px per column the left part holds 4 columns.
- The page still scrolls by `transform` when focus enters or leaves the grid. The right column scrolls with the page.
- Ticket 07's keys stay: Down from the last track enters the grid; Up from the grid's top row returns to the focus held before; Back from the grid puts focus on Play and scrolls to the top; OK opens the album.
- Down from the bottom of the right column enters the grid. Right from the grid's last column moves into the right column if it has a focusable part beside the focused row; otherwise it does nothing.
- The bio may show more lines, now that the column has the room below the page. Keep 28 px text and the ellipsis on the last line.

## Acceptance criteria

- [x] Similar albums is a 4-column grid under the track list, left of the right column, with 240 px tiles.
- [x] On an album with a long bio and several genre chips, no part of the right column shows inside or behind the grid, before or after Down into the grid.
- [x] The right column stays beside the grid while the page scrolls.
- [x] Ticket 07's key moves still work: Down from the last track, Down from the bottom of the right column, Up from the top row, Back, and OK.
- [x] About this album still ends with an ellipsis and the full-text panel still opens.
- [x] The playing album mark still shows on a Similar albums tile.
- [x] Tests drive the public interface (key actions, screens through the fake DOM). Mocks only at `fetch`, the audio player, the clock and the store.
- [x] Performance rules hold: animate only `transform` and `opacity`; pooled tiles, no DOM nodes made while scrolling; exact image sizes; body text at least 28 px; every CSS feature works on Chromium 56. Record a `__bench` of 14 × Down from track 1 on *Around the Fur*, before and after (before: fps 59–60, p95 21 ms).
- [x] `./scripts/dev.sh ./scripts/check.sh` passes.

## Notes

Layout from the user, 2026-11-30: "similar albums could be in column with info continuing on right". Code: `app/js/screens/album.js` (`PAGE_H`, zones), `app/js/ui/similar-albums.js`, `.similar-albums` and `.album-side` in `app/css/app.css`.

## Comments

2026-11-30, NU7090 dev build. Similar albums is a 4-column grid at x 88–1288 (two rows for six albums); the right column starts at x 1424. On *Around the Fur* the review shows its 560-character cut whole (24-line clamp), and the genre chips sit beside the grid after Down into it. The user checked the layout on the TV: pass.

Right from the grid's last column does nothing: the column has no focusable part beside the grid rows on the albums checked.

`__bench`, 14 × Down from track 1, 250 ms, three runs: before (full-width grid) fps 59–60, p50 17 ms, p95 21 ms, max 29–33 ms; after fps 59–60, p50 17 ms, p95 22–23 ms, max 28–36 ms.
