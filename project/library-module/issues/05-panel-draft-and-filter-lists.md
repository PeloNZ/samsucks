# 05: `createLibrary` owns the panel draft and the filter lists

Status: ready-for-agent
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

- [ ] New module tests first, no DOM: opening asks for one list per value filter; a failed list shows `'error'` and `retryList` retries while the other lists keep working; Any removes one filter and keeps the others; three value filters close into one items request; closing with no change makes no request and no save, including after a flag is turned off and on; a list answer after close is ignored; a saved value the server no longer lists is dropped with one reload.
- [ ] Matching screen tests shrink to the DOM rule: row text, focus class, "Could not load. Press Enter to retry", no new DOM node on panel moves. No case is dropped.
- [ ] `node tools/ui-check.mjs library` passes.
- [ ] `tsc -p jsconfig.json` reports zero errors.
- [ ] `./scripts/dev.sh ./scripts/check.sh` passes.
