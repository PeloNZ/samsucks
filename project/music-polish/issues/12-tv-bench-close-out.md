# 12: TV bench and close-out

Status: resolved
Blocked by: 04, 07, 08, 09, 10
Spec: `project/music-polish/spec.md`
User stories: performance rules

## What to build

On the dev TV, run `__bench` on a dev build of `chris-dev` and of this branch for: the Albums library grid scroll (with the mark and no ✓), the album page scroll into Similar albums, and the artist page album grid scroll. Record the results in the README performance notes with the TV model. Check the layout on the TV: Similar albums grid, About this album, the mark, and the Up next columns.

## Acceptance criteria

- [x] `__bench` results before and after, with the TV model, are in the README.
- [x] No measured regression, or each regression has a follow-up ticket.
- [x] The layout points above are checked on the TV.
- [ ] `./scripts/dev.sh ./scripts/check.sh` passes.

## Notes

Needs the user at the TV.

## Comments

2026-11-30, NU7090, dev builds of `chris-dev` and `music-polish`, three `__bench` runs each. Results are in the README performance notes.

- Albums grid (15 × Down) and Deftones Albums tab grid: no change.
- Album page, 14 × Down into Similar albums: p95 21 ms against 17–18 ms, fps 59–60 in both. The after build scrolls into a grid that the before build lacks. The user accepted it: no follow-up ticket.

Layout checks on the TV (user):

- About this album: pass. The bio takes about 2/3 of the column; facts and genre chips fill the rest. The column runs under the Similar albums grid when the page scrolls down: ticket 14.
- Similar albums grid: pass.
- Up next columns on *Around the Fur*: pass.
- Playing album mark on the Deftones Albums tab: pass.
