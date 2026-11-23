# Closing the filter panel reloads the grid when the filters did not change

Status: resolved
Category: bug
Source: architecture review of the library screen (read from the code; not seen on the TV)

## Agent brief
**Problem:** `closePanel` in `app/js/screens/library.js:132-139` decides whether to save and reload with `JSON.stringify(view.filters) !== JSON.stringify(viewAtOpen.filters)`. The result depends on key order. `setFilter` (`app/js/library-view.js:92-97`) deletes a key when a filter turns off and adds it back at the end when it turns on.

**Repro:**
1. Open a Movies library with "Unwatched only" on and a genre chosen. `view.filters` is `{ unwatched: true, genre: … }`.
2. Press blue to open the panel.
3. Turn "Unwatched only" off, then on. `setFilter` deletes the key and adds it back last, so `view.filters` is `{ genre: …, unwatched: true }`.
4. Close the panel. The filter values are the same as at open, but the two JSON strings differ. The screen saves and sends a new items request.

**Required behaviour:**
- Closing the panel makes no request and no save when every filter has the same value as at open. Order of keys does not matter. Two values are the same when both are `true`, or both have the same `key`.
- Closing with a real change still saves once and reloads once.

**Acceptance:**
- A failing test first, in `test/library.test.mjs`: turn Unwatched only off and on again, close the panel, and assert no new items request and no new saved value. Watch it fail for the reason above.
- The existing test "closing the panel with no change makes no request" stays green.
- `./scripts/dev.sh ./scripts/check.sh` passes.
- `node tools/ui-check.mjs library` passes.

**Out of scope:** the Library module refactor (`project/library-module/spec.md`). Fix the comparison in `closePanel` only.

## Answer
`closePanel` now calls `sameFilters` (`app/js/library-view.js`), which compares filters by id and by value `key` (a flag is `true`). Key order no longer counts. The red test is "turning a filter off and on again in one panel visit makes no request and no save" in `test/library.test.mjs`; it failed with a third items request before the fix. `check.sh` and `ui-check library` pass. Not run on the TV.
