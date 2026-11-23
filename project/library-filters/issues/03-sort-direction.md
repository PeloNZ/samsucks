# 03: Sort direction in the library

Status: ready-for-agent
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
