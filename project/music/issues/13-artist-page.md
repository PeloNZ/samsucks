# 13: Artist page

Status: resolved
Blocked by: 06

## What to build

Enter on an artist opens the artist page. It shows an albums row and a Play all button. Enter on an album opens the album page. Play all plays every track of the artist.

- Albums row from the artist's children, with "Artist · year" on each tile.
- Play all calls `POST /playQueues` with the artist `uri`. The tracks come from `/library/metadata/{artistKey}/allLeaves`.
- The chip shows on this page (ticket 11 adds it to every page; this page uses the shared component).

Spec: `project/music/spec.md` (Album, artist and playlist pages).

## Acceptance criteria

- [x] Tests are written and seen failing first for the artist open route and the Play all queue request.
- [x] Enter on an artist tile opens the artist page.
- [x] The albums row opens album pages.
- [x] Play all starts a queue for the artist.
- [x] The `music` ui-check scenario checks: artist opens, Play all starts a track.
- [x] Every new web API and CSS feature works in Chromium 56.
- [x] `tsc -p jsconfig.json` has zero errors; `./scripts/dev.sh ./scripts/check.sh` passes.

## Answer

Enter on an artist tile opens the artist page: photo (360 px), name, a Play all button and an Albums row. Down moves from the button to the row; Up moves back. Enter on an album opens the album page.

- `music.play` with an artist source sends `POST /playQueues` with the artist metadata `uri`; the server builds the queue from all the artist's tracks.
- The albums come from `server.children`; tiles read "Artist · year" through the registry.
- Code: `app/js/screens/artist.js`, `test/artist-screen.test.mjs`; the `music` ui-check scenario checks artist open and Play all.

Checks: check.sh (tsc zero errors) and `node tools/ui-check.mjs music` pass.

Not built: the chip (ticket 11) and Shuffle. The prototype shows Shuffle; the ticket asks for Play all only.

Review fixes (`023bae0`): Play all now opens now-playing through `playMusic` in `nav.js`, and the source is `{ kind: 'artist', item }`.
