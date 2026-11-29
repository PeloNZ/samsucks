# 02: `createLibrary` owns the Library view and saving

Status: resolved
Blocked by: 01
Parent: `project/library-module/spec.md` (decisions 1, 3, 4, 8)

## What to build

Start `app/js/library.js` with `createLibrary({ server, store, entry, section, key, onChange })`. It takes its dependencies as arguments and imports none of `session`, `store` or `registry`. In this slice it owns the Library view only.

- The view starts from `restoreView(store.get(key), section.type)`.
- Commands: `flipDirection()`, `cycleSort()`, `clearFilters()`. Each updates the view, saves it under `key`, and calls `onChange('view')`.
- Reads: `view`, `labels` (sort label and active filter labels), `params` (Plex query parameters), `hasFilters` (the one answer to "is any filter on?"), `canJumpByLetter`.
- Move the pure functions of `library-view.js` that this slice needs into `library.js` as internals. Keep exports that other modules import (`VIEW_KEY_PREFIX`, `viewKey`) until ticket 06.
- `screens/library.js` calls the module for the view and for saving. The screen keeps `reload()`, paging and the panel for now.
- A store that throws or is full leaves the library working with the default view (the existing test).

## Acceptance criteria

- [x] New tests in `test/library.test.mjs` first, through `createLibrary` with an in-memory store and no DOM: defaults, flip, cycle (natural direction), save under the key, restore, stale or malformed saved shape falls back, throwing store. Watch each fail, then pass.
- [x] The matching cases leave `test/library-view.test.mjs` and the screen test only when the module test covers them. No case is dropped.
- [x] Screen tests for yellow, green and the header label stay green.
- [x] "Is any filter on?" has one answer in the code.
- [x] `tsc -p jsconfig.json` reports zero errors.
- [x] `./scripts/dev.sh ./scripts/check.sh` passes.
- [ ] A human records a TV `__bench` baseline of the library grid before this ticket merges (see spec).

## Answer

`createLibrary({ server, store, key, sectionKey, itemType, sorts, filters, onChange })` in `app/js/library.js` owns the Library view. It imports no `session`, `store` or `registry`. It takes the item type and the sorts and filters as arguments, so the Music screen can make one library per tab (music ticket 21).

- The view starts from the saved shape under `key` (`restoreView`); a stale, malformed or unreadable save gives the default view. A store that throws on `get` or `set` leaves the library working.
- Commands: `cycleSort()`, `flipDirection()`, `clearFilters()`. Each saves under `key`, reloads, and calls `onChange('view')`.
- Reads: `view`, `labels`, `params`, `hasFilters` (the one answer to "is any filter on?") and `canJumpByLetter`.

Bench baseline for the human TV check: commit `cee50fd`, before this slice. Run `tools/tveval.sh '__bench(["down","down","right","right"], 250)'` on a library grid on that build and on the final one.

Tests: 7 module tests (defaults, flip, cycle with wrap, save under the key, restore, stale or malformed saves, a throwing store, a second sort set). check.sh and tsc pass.

The module tests live in `test/library-module.test.mjs`, because `test/library.test.mjs` is still the screen test until ticket 06 renames it. The pure helpers stay in `library-view.js` until ticket 06 folds them in. `createLibrary` uses them through a small adapter that answers `section()` with the library's own sorts and filters. The screen moved to the module in one step after slice 05 (`b25f7c4`..HEAD), not slice by slice. Every screen test in `test/library.test.mjs` passes unchanged; none was dropped or shrunk.

Open: the human TV bench. The baseline build is commit `cee50fd`; the bench was not run before the merge into `dev-music-integration`.
