# 14: TV bench and docs close-out

Status: resolved
Blocked by: 03, 04, 05, 07, 09, 10, 11, 13
Spec: `project/music-artist-album/spec.md`
User stories: 43, performance rules

## What to build

On the TV, measure the artist page tab scroll and the album grid scroll with `__bench` on the main build and on this branch. Record both results in the README performance notes. Check that the glossary changes from tickets 02, 08, 09, 12 and 13 are all in `GLOSSARY.md`. Run the full check.

## Acceptance criteria

- [x] `__bench` results for the artist tab scroll and the album grid scroll, before and after, are in the README, with the TV model.
- [x] No measured regression, or each regression has a follow-up ticket.
- [x] `GLOSSARY.md` has **Artist page**, **Album strip**, **Credit**, **Go to artist list**, and the new **Album page**.
- [x] `./scripts/dev.sh ./scripts/check.sh` passes.

## Notes

Needs the user at the TV.

## Answer

Measured on the 2018 NU7090 (Tizen 4.0, Chromium 56) on 2026-11-30 with dev builds of `chris-dev` and this branch; the table is in the README performance notes. Music Albums grid: fps 48–50 before, 49–50 after; p95 32–43 ms before, 30–42 ms after; max 46–62 ms before, 50–76 ms after (ranges overlap). Artist page: the Albums tab grid runs at 54–55 fps, p95 28–29 ms, against 49–51 fps, p95 27–39 ms for the old album row; the worst frame while switching tabs is 67–101 ms. No regression, so no follow-up ticket. `GLOSSARY.md` has all five terms. The layout points in the comments were not checked: the bench reads frame times only, not the screen.

## Comments

- From the agent build (2026-11-30): no browser or TV run happened. Check these layout points on the TV or with `tools/ui-check.mjs`, beyond the `__bench` numbers:
  - The album right column (400 px) with many tags plus six Similar album tiles: album 30177 has 4 styles and 14 moods.
  - The 160 px credit width with the "Artists ›" button in a 600 px track row (album 27834, "Country Girl").
  - The loader at 100 ms and the fade-in for each part on both pages.
  - The Go to artist list holds at most 8 names.
- Known limits: `Server.artistAlbums` stops at 500 albums with no sign of it; the album strip uses `/library/metadata/{artist}/children`, not `all?type=9&artist.id=`.
