# 03: Sort direction in the library

Status: resolved
Blocked by: 02
Parent: `project/library-filters/spec.md`

## What to build

The viewer flips the sort direction in a library. The header shows the field and the direction, for example "Rating ▼". Yellow cycles the field as today and resets the direction to the field's natural one. Green flips it. The grid reloads, focus returns to the first item, and the request carries the direction.

The letter jump runs only for A–Z ascending; every other state jumps by page. The hint bar shows yellow Sort, green Direction and CH ▲▼ Jump, and hides the keys a section does not support.

The server's items call accepts the sort with a direction. The screen reads its sorts from the registry through the library-view module, so it holds no video-type list.

Perf: the reload reuses the tile pool and creates no tiles.

## Acceptance criteria

- [ ] Screen test (fake Plex, `onKey`): green flips the direction and the next items request carries it; the header shows it.
- [ ] Yellow cycles the field and resets the direction.
- [ ] A response that arrives for an old sort is ignored.
- [ ] Letter jump works for A–Z ascending and jumps by page otherwise.
- [ ] Server test: the items request has the sort with the direction, in the form ticket 01 recorded.
- [ ] No DOM node is created while the grid reloads.
- [ ] `./scripts/dev.sh ./scripts/check.sh` passes.

## Answer

Green flips the direction; yellow cycles the field and resets it; the header shows e.g. "Rating ▼". `library.js` reads sorts from the registry through `app/js/library-view.js`. Rating now sends `rating:desc` (was `audienceRating:desc`). Tests: `test/library.test.mjs` (6), `test/server.test.mjs` (1), `ui-check library` (11 PASS). Branch `dev-lf-03-sort-direction`, tip f0887b9.

Not tested: the hint bar hiding keys for a section with no sorts (only movie and show exist). The screen still calls `/firstCharacter`; ticket 01 did not check it.
