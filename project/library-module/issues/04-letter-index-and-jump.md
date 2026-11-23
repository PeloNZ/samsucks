# 04: `createLibrary` owns the letter index and the jump

Status: ready-for-agent
Blocked by: 03
Parent: `project/library-module/spec.md` (decisions 1, 6)

## What to build

Move `loadLetters`, the `letters` list and the letter search of `jump()` from `screens/library.js` into `createLibrary`.

- `reload()` clears the letters and, when `canJumpByLetter`, asks `server.firstCharacters(section.key, type)` (ticket 01). A letters answer for an old generation is ignored. A failed answer leaves the letters empty and logs nothing the user sees.
- `jump(fromIndex, dir)` returns `{ index, letter }` for a letter jump, or `null` when the jump is a page jump. It clamps at the first and last letter.
- Calls `onChange('letters')` when letters land.
- The screen calls `jump`. On a result it calls `grid.focusIndex(index)` and shows the letter in the focus line. On `null` it calls `grid.moveRows(dir * 3)`.

## Acceptance criteria

- [ ] New module tests first, no DOM: letters load only for A–Z ascending with no filter; a letters answer after a sort change is ignored; a letters answer after a filter change is ignored; `jump` returns the next and previous letter start and clamps at both ends; `jump` returns `null` for any other order.
- [ ] Matching screen tests move to the module. The screen test keeps: CH calls `grid.focusIndex` for a letter jump and `grid.moveRows` for a page jump. No case is dropped.
- [ ] `tsc -p jsconfig.json` reports zero errors.
- [ ] `./scripts/dev.sh ./scripts/check.sh` passes.
