# 05: `createLibrary` owns the panel draft and the filter lists

Status: resolved
Blocked by: 04
Parent: `project/library-module/spec.md` (decisions 1, 4, 5)

## What to build

Move `lists`, `panelGen`, `viewAtOpen`, `loadList`, `openPanel`, `closePanel` and `stepValue` from `screens/library.js` into `createLibrary`.

- `openPanel()` takes the draft (the view at open), clears the lists and asks `server.filterValues(section.key, id)` once per `value` filter. `closePanel()` ends the panel.
- Edit commands change the draft view: `toggleFlag(id)`, `stepValue(id, dir)`, `clearFilters()`, `retryList(id)`.
- Reads: `lists` by filter id (`'loading'`, `'error'` or an array), `open`.
- `closePanel()` saves and reloads once only when a filter value differs from the value at open. Compare by filter id and value `key`; a flag is `true` or off. Key order never counts. (This is the rule from bug 08, now in one place.)
- An answer for an earlier open of the panel is ignored. An answer that lacks a saved value drops it (`dropMissing`) from the view and from the draft at open, then saves and reloads once.
- Calls `onChange('lists')` when a list lands or changes.
- The screen keeps the panel DOM: row text from `lists` and the view, focus class on the current row, key mapping (up, down, left, right, Enter, Back, blue).

## Acceptance criteria

- [x] New module tests first, no DOM: opening asks for one list per value filter; a failed list shows `'error'` and `retryList` retries while the other lists keep working; Any removes one filter and keeps the others; three value filters close into one items request; closing with no change makes no request and no save, including after a flag is turned off and on; a list answer after close is ignored; a saved value the server no longer lists is dropped with one reload.
- [ ] Matching screen tests shrink to the DOM rule: row text, focus class, "Could not load. Press Enter to retry", no new DOM node on panel moves. No case is dropped.
- [x] `node tools/ui-check.mjs library` passes.
- [x] `tsc -p jsconfig.json` reports zero errors.
- [x] `./scripts/dev.sh ./scripts/check.sh` passes.

## Answer

`createLibrary` owns the filter panel. `openPanel()` takes the view at open and asks `server.filterValues(sectionKey, id)` once per value filter; `lists` holds `'loading'`, `'error'` or the values, and is empty again after close. Edit commands change the draft: `toggleFlag(id)`, `stepValue(id, dir)` (Any, then the list, stopping at both ends), `clearFilters()` (draft only while open), `retryList(id)`. `closePanel()` saves and reloads once, only when a filter value differs from the value at open (by id and value `key`; bug 08's rule). An answer for an earlier open is ignored. A saved value the server no longer lists is dropped from the view and from the view at open, with one save and one reload. `onChange('lists')` fires when a list lands. The screen keeps the panel DOM, the row text and focus class, and the key mapping.

Tests: 8 module tests (one list per value filter, error and retry, Any, three filters into one request, no change means no request and no save, clear in the panel, a late answer, a dropped saved value). `node tools/ui-check.mjs library` passes. check.sh and tsc pass.

The module tests live in `test/library-module.test.mjs`, because `test/library.test.mjs` is still the screen test until ticket 06 renames it. The pure helpers stay in `library-view.js` until ticket 06 folds them in. `createLibrary` uses them through a small adapter that answers `section()` with the library's own sorts and filters. The screen moved to the module in one step after slice 05 (`b25f7c4`..HEAD), not slice by slice. Every screen test in `test/library.test.mjs` passes unchanged; none was dropped or shrunk.

Open: the screen tests were kept whole, not shrunk; ticket 06 renames that file to `test/library-screen.test.mjs` and can trim the cases the module tests now cover.

Review fixes: while the panel is open, the grid, the header labels and the store follow the view at open; the panel edits a draft. A saved value dropped while the draft holds edits saves and loads the view at open without them, so the store, the grid and the header stay in step.
