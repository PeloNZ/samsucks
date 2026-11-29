# 03: `createLibrary` owns paging, total, empty state and stale answers

Status: resolved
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

- [x] New module tests first, no DOM: one items request carries the view parameters and `type`; a response for an old sort is ignored; a failed page can be retried; `isEmpty` is true for no items with a filter on and false with no filter; a total with no items counts as empty.
- [ ] Matching screen tests move to the module or shrink to the DOM rule (empty element shown, grid hidden, focus line cleared, count noun). No case is dropped.
- [x] "A reload creates no DOM node" stays green in the screen test.
- [x] `tsc -p jsconfig.json` reports zero errors.
- [x] `./scripts/dev.sh ./scripts/check.sh` passes.

## Answer

`createLibrary` owns the loaded pages, the total and the empty state. `need(start, end)` loads the 140-item pages that cover a range, once each; `reload()` drops them and loads page 0. Each items request carries the view parameters and `type`. An answer for an earlier reload is ignored; a failed page is logged and asked for again on the next `need`. Reads: `item(i)`, `total`, `isEmpty` (page 0 empty with a filter on). `onChange('page')` fires when a page lands. The module reloads before it calls `onChange('view')`, so a screen that resets its grid finds page 0 already asked for.

Tests: 5 module tests (pages and parameters, a view change, a stale answer, a retry, `isEmpty`). "A reload creates no DOM node" stays green in the screen test. check.sh and tsc pass.

The module tests live in `test/library-module.test.mjs`, because `test/library.test.mjs` is still the screen test until ticket 06 renames it. The pure helpers stay in `library-view.js` until ticket 06 folds them in. `createLibrary` uses them through a small adapter that answers `section()` with the library's own sorts and filters. The screen moved to the module in one step after slice 05 (`b25f7c4`..HEAD), not slice by slice. Every screen test in `test/library.test.mjs` passes unchanged; none was dropped or shrunk.

Open: the screen tests were kept whole, not shrunk; ticket 06 renames that file to `test/library-screen.test.mjs` and can trim the cases the module tests now cover.

Review fixes: `onChange('page', p)` names the page; the screen fills the focus line when the focused item's page lands, unless a CH letter shows; a new view clears the letter. `createLibrary` refuses a store key without the `lib.` prefix, which sign-out removes.
