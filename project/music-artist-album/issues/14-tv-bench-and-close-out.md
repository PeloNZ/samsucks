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
