# 02: `createLibrary` owns the Library view and saving

Status: ready-for-agent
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

- [ ] New tests in `test/library.test.mjs` first, through `createLibrary` with an in-memory store and no DOM: defaults, flip, cycle (natural direction), save under the key, restore, stale or malformed saved shape falls back, throwing store. Watch each fail, then pass.
- [ ] The matching cases leave `test/library-view.test.mjs` and the screen test only when the module test covers them. No case is dropped.
- [ ] Screen tests for yellow, green and the header label stay green.
- [ ] "Is any filter on?" has one answer in the code.
- [ ] `tsc -p jsconfig.json` reports zero errors.
- [ ] `./scripts/dev.sh ./scripts/check.sh` passes.
- [ ] A human records a TV `__bench` baseline of the library grid before this ticket merges (see spec).
