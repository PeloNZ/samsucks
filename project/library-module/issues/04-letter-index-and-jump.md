# 04: `createLibrary` owns the letter index and the jump

Status: resolved
Blocked by: 03
Parent: `project/library-module/spec.md` (decisions 1, 6)

## What to build

Move `loadLetters`, the `letters` list and the letter search of `jump()` from `screens/library.js` into `createLibrary`.

- `reload()` clears the letters and, when `canJumpByLetter`, asks `server.firstCharacters(section.key, type)` (ticket 01). A letters answer for an old generation is ignored. A failed answer leaves the letters empty and logs nothing the user sees.
- `jump(fromIndex, dir)` returns `{ index, letter }` for a letter jump, or `null` when the jump is a page jump. It clamps at the first and last letter.
- Calls `onChange('letters')` when letters land.
- The screen calls `jump`. On a result it calls `grid.focusIndex(index)` and shows the letter in the focus line. On `null` it calls `grid.moveRows(dir * 3)`.

## Acceptance criteria

- [x] New module tests first, no DOM: letters load only for A–Z ascending with no filter; a letters answer after a sort change is ignored; a letters answer after a filter change is ignored; `jump` returns the next and previous letter start and clamps at both ends; `jump` returns `null` for any other order.
- [x] Matching screen tests move to the module. The screen test keeps: CH calls `grid.focusIndex` for a letter jump and `grid.moveRows` for a page jump. No case is dropped.
- [x] `tsc -p jsconfig.json` reports zero errors.
- [x] `./scripts/dev.sh ./scripts/check.sh` passes.

## Answer

`createLibrary` owns the letter index. `reload()` clears it and, only on the first sort ascending with no filter, asks `server.firstCharacters(sectionKey, itemType)`. An answer for an earlier reload (a sort or filter change) is ignored; a failed answer leaves no letters and shows nothing. `onChange('letters')` fires when letters land. `jump(from, dir)` returns `{ index, letter }`, clamped at the first and last letter, or `null` for a page jump; the screen then calls `grid.focusIndex` or `grid.moveRows(dir * 3)`.

Tests: 4 module tests (letters only for A–Z ascending, jumps and both ends, a stale answer after a sort change and after a filter change, a failed answer). The screen tests for CH by letter and by page stay green. check.sh and tsc pass.

The module tests live in `test/library-module.test.mjs`, because `test/library.test.mjs` is still the screen test until ticket 06 renames it. The pure helpers stay in `library-view.js` until ticket 06 folds them in. `createLibrary` uses them through a small adapter that answers `section()` with the library's own sorts and filters. The screen moved to the module in one step after slice 05 (`b25f7c4`..HEAD), not slice by slice. Every screen test in `test/library.test.mjs` passes unchanged; none was dropped or shrunk.
