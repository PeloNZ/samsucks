# 13: Artist page

Status: ready-for-agent
Blocked by: 06

## What to build

Enter on an artist opens the artist page. It shows an albums row and a Play all button. Enter on an album opens the album page. Play all plays every track of the artist.

- Albums row from the artist's children, with "Artist · year" on each tile.
- Play all calls `POST /playQueues` with the artist `uri`. The tracks come from `/library/metadata/{artistKey}/allLeaves`.
- The chip shows on this page (ticket 11 adds it to every page; this page uses the shared component).

Spec: `project/music/spec.md` (Album, artist and playlist pages).

## Acceptance criteria

- [ ] Tests are written and seen failing first for the artist open route and the Play all queue request.
- [ ] Enter on an artist tile opens the artist page.
- [ ] The albums row opens album pages.
- [ ] Play all starts a queue for the artist.
- [ ] The `music` ui-check scenario checks: artist opens, Play all starts a track.
- [ ] Every new web API and CSS feature works in Chromium 56.
- [ ] `tsc -p jsconfig.json` has zero errors; `./scripts/dev.sh ./scripts/check.sh` passes.
