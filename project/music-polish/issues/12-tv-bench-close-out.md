# 12: TV bench and close-out

Status: ready-for-human
Blocked by: 04, 07, 08, 09, 10
Spec: `project/music-polish/spec.md`
User stories: performance rules

## What to build

On the dev TV, run `__bench` on a dev build of `chris-dev` and of this branch for: the Albums library grid scroll (with the mark and no ✓), the album page scroll into Similar albums, and the artist page album grid scroll. Record the results in the README performance notes with the TV model. Check the layout on the TV: Similar albums grid, About this album, the mark, and the Up next columns.

## Acceptance criteria

- [ ] `__bench` results before and after, with the TV model, are in the README.
- [ ] No measured regression, or each regression has a follow-up ticket.
- [ ] The layout points above are checked on the TV.
- [ ] `./scripts/dev.sh ./scripts/check.sh` passes.

## Notes

Needs the user at the TV.
