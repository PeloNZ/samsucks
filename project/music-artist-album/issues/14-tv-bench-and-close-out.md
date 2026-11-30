# 14: TV bench and docs close-out

Status: ready-for-human
Blocked by: 03, 04, 05, 07, 09, 10, 11, 13
Spec: `project/music-artist-album/spec.md`
User stories: 43, performance rules

## What to build

On the TV, measure the artist page tab scroll and the album grid scroll with `__bench` on the main build and on this branch. Record both results in the README performance notes. Check that the glossary changes from tickets 02, 08, 09, 12 and 13 are all in `GLOSSARY.md`. Run the full check.

## Acceptance criteria

- [ ] `__bench` results for the artist tab scroll and the album grid scroll, before and after, are in the README, with the TV model.
- [ ] No measured regression, or each regression has a follow-up ticket.
- [ ] `GLOSSARY.md` has **Artist page**, **Album strip**, **Credit**, **Go to artist list**, and the new **Album page**.
- [ ] `./scripts/dev.sh ./scripts/check.sh` passes.

## Notes

Needs the user at the TV.

## Comments

- From the agent build (2026-11-30): no browser or TV run happened. Check these layout points on the TV or with `tools/ui-check.mjs`, beyond the `__bench` numbers:
  - The album right column (400 px) with many tags plus six Similar album tiles: album 30177 has 4 styles and 14 moods.
  - The 160 px credit width with the "Artists ›" button in a 600 px track row (album 27834, "Country Girl").
  - The loader at 100 ms and the fade-in for each part on both pages.
  - The Go to artist list holds at most 8 names.
- Known limits: `Server.artistAlbums` stops at 500 albums with no sign of it; the album strip uses `/library/metadata/{artist}/children`, not `all?type=9&artist.id=`.
