# Library module

Status: ready-for-agent
Size: L (six slices)
Depends on: `project/bugs/issues/08-filter-panel-reloads-on-key-order.md`
Source: architecture review of 2026-11-24, candidate 1

## Problem Statement

`app/js/screens/library.js` (330 lines) holds both the DOM and all the state of one library: loaded pages and total, the letter index, the filter value lists, the filter panel draft (`viewAtOpen`), saving, and the guards that drop stale answers (`generation`, `panelGen`). `app/js/library-view.js` holds 13 small pure functions. Deleting it would move code, not remove complexity: the behaviour that breaks is the order in which the screen calls them.

Results:

- `closePanel` compares `JSON.stringify` of the filters, so a change in key order triggers a save and a reload (bug 08).
- `loadList` must keep `view` and `viewAtOpen` in step by hand.
- "Is any filter on?" has two answers: `viewLabels(view).filters.length` and `Object.keys(view.filters).length`.
- `loadLetters` calls `server.get('/library/sections/…/firstCharacter')` and reads `Directory`. Every other library call has a named `Server` method.
- `test/library.test.mjs` (35 tests, 694 lines) needs a hand-written DOM, a `localStorage` fake and dynamic `import()`, because the logic cannot run without the screen.

## Solution

One deep module, `createLibrary()` in `app/js/library.js`, owns all state of one open library. The screen draws that state and maps keys to commands.

## Decisions

1. The module owns the Library view, loaded pages and total, the empty-state flag, the letter index and jump, the filter value lists, the panel draft, saving and restoring, and stale answers.
2. The screen keeps the DOM, key-to-command mapping, `Grid`, ambience and the focus line.
3. The module takes `server`, `store` and the section's registry entry as arguments. It imports no singleton (`session`, `store`, `registry`). Pattern: `connection.js`, `playback/session.js`.
4. The module tells the screen about changes through one `onChange(what)` callback. `what` is one of `'view'`, `'page'`, `'letters'`, `'lists'`. The screen reads state from the module.
5. The module owns the panel draft. Open, edit and close are commands. Close saves and reloads only when a filter value differs from the value at open. Compare by filter id and value `key`, not by key order.
6. The module answers a letter jump from a grid index: the target index and letter, or nothing when the jump is a page jump.
7. `Server` gains a named method for `/library/sections/:id/firstCharacter` that returns `[{ title, size }]`.
8. `library-view.js` folds into `app/js/library.js`. `VIEW_KEY_PREFIX` moves with it. `session.signOut` imports it from the new file.
9. Sections only. Photo album grids are out of scope (ADR 0003: a seam with one user is a guess).

## Tests

- `test/library.test.mjs` is rewritten on `createLibrary` with a fake server and an in-memory store. No DOM, no globals. It covers sort, direction, filters, paging, stale answers, letters, jump, saving, restoring and drop-missing.
- The old screen tests move to `test/library-screen.test.mjs` and keep only DOM rules: hint text, count noun, empty state, panel row text, no new DOM nodes on reload or panel moves.
- `test/library-view.test.mjs` goes when the module tests cover its cases.
- Each slice moves its tests with its code. Write the new test red first; do not weaken or drop a case.

## Out of scope

- Photo album grids and any shape for them.
- `Grid` focus and the tile pool.
- Stale-response guards in other screens (`search.js`, `detail.js`, `player.js`).
- The image size rule shared by tiles and prefetch (`library.js:173` uses `thumb` and `tile.w`; a separate candidate).

## Slices

| Ticket | Slice |
| --- | --- |
| 01 | `Server` named letters method |
| 02 | Library view and saving |
| 03 | Paging, total, empty state, stale answers |
| 04 | Letter index and jump |
| 05 | Panel draft and filter lists |
| 06 | Remove `library-view.js`, rename screen test, glossary, ui-check, TV bench |

## Verification

- `./scripts/dev.sh node --import ./test/setup.mjs --test 'test/**/*.test.mjs'`
- `./scripts/dev.sh ./scripts/check.sh`
- `node tools/ui-check.mjs library`
- TV: `tools/tveval.sh '__bench(["down","down","right","right"], 250)'` on the library grid, before ticket 02 and after ticket 06. A human runs it. Grid scroll must not get slower.
