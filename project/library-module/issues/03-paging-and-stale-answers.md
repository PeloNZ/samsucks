# 03: `createLibrary` owns paging, total, empty state and stale answers

Status: ready-for-agent
Blocked by: 02
Parent: `project/library-module/spec.md` (decisions 1, 4)

## What to build

Move `loadPage`, the `pages` map, `items`, `generation`, `PAGE` and the total from `screens/library.js` into `createLibrary`.

- Commands: `need(start, end)` loads the pages that cover the range (the grid's `onNeed`); `reload()` bumps the generation and starts page 0. The view commands from ticket 02 call `reload()`.
- Reads: `item(i)`, `total`, `isEmpty` (page 0 has no item and a filter is on). The screen picks the singular or plural noun from `total`.
- An answer that arrives for an old generation is ignored. A failed page logs and allows a retry.
- Calls `onChange('page')` when a page lands.
- The screen draws: it sets the grid total, refreshes the grid, toggles the empty element and writes the count.

## Acceptance criteria

- [ ] New module tests first, no DOM: one items request carries the view parameters and `type`; a response for an old sort is ignored; a failed page can be retried; `isEmpty` is true for no items with a filter on and false with no filter; a total with no items counts as empty.
- [ ] Matching screen tests move to the module or shrink to the DOM rule (empty element shown, grid hidden, focus line cleared, count noun). No case is dropped.
- [ ] "A reload creates no DOM node" stays green in the screen test.
- [ ] `tsc -p jsconfig.json` reports zero errors.
- [ ] `./scripts/dev.sh ./scripts/check.sh` passes.
