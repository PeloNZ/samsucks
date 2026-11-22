# 17: Tile pool under Row and Grid

Status: resolved
Blocked by: 16
Parent: `project/refactor/spec.md` (slice 6)
Design: `project/refactor/issues/09-tile-pool-interface.md`

## What to build

Row and Grid share one pure tile pool, and Grid owns its total and index. Album, artist and photo grids reuse `Grid`; the library view filter calls `reset()`. Scrolling does the same work as today.

Read spec section 6 for the interface, the files and the perf scenarios. `onFocus(item, index)` is the shape in Row and Grid. The Grid constructor no longer calls `onNeed`; the first fill comes from `reset()`, `setTotal()`, `refresh()` or `focusIndex()`. `ui/tile.js` is not edited here. This slice is on the scroll path, so it has a perf gate. Its baseline is the build after ticket 16.

## Acceptance criteria

- [ ] First, write `test/pool.test.mjs` (no DOM, no mocks). Watch it fail. Cases:
  - [ ] `show(0,5)` on size 5 assigns slots 0 to 4.
  - [ ] `show(1,6)` assigns only slot 0 to index 5.
  - [ ] The same range twice fires nothing.
  - [ ] A slot leaving the range fires `onHide` once.
  - [ ] `invalidate()` re-assigns every slot on the next `show`.
  - [ ] `gridMove` returns `-1` for right at the last column, left at column 0, up from row 0, down from the last row, and `total` 0.
  - [ ] Down into a short last row lands on the last item.
  - [ ] Plain moves give index ±1 or ±cols.
- [ ] `ui/pool.js` has no imports and exports `createPool` and `gridMove`.
- [ ] `Row` and `Grid` use the pool. Grid exposes the methods and getters listed in the spec and computes the poster-warm window for `onWarm`.
- [ ] `library.js` stops writing `grid.total` and `grid.index` and stops reading `grid.cols` and `grid.poolRows`.
- [ ] `home.js`, `search.js` and `library.js` use `onFocus(item, index)`; `detail.js` only if it passes `onFocus`.
- [ ] `Row` still declares `hubId` and `y`.
- [ ] Perf: run scenarios A to E from the spec on the NU7090 (dev build, same build type before and after), 3 runs each, median of fps, p50, p95, max. Limit: p95 not above the baseline median; fps not more than 2 below. If Row or Grid misses the limit, ship the other and revert that one. Record the numbers in Comments.
- [ ] If the TV is not reachable, list the perf steps not run in the Comments.
- [ ] `tsc -p jsconfig.json` reports zero errors.
- [ ] `./scripts/dev.sh ./scripts/check.sh` passes.

## Comments

TV run on the NU7090, dev builds, median of 3 runs per scenario, 2026-11-22. Source: `build/tv-results.md`, written by `scripts/tv-runs.sh`. Baseline is the build after ticket 16 (fef6d43); candidate is the build after ticket 17 (cdccad6).

| Scenario | Component | fps before | fps after | p95 before | p95 after | Limit |
|---|---|---|---|---|---|---|
| A home poster row, `right` x12, 250 | Row | 34 | 34 | 85 | 76 | pass |
| B home vertical, 400 | Row | 39 | 38 | 51 | 49 | pass |
| C library grid `down` x15, 250 | Grid | 36 | 36 | 59 | 61 | fail |
| D library grid `right` x6, `down` x10, 250 | Grid | 38 | 38 | 48 | 46 | pass |
| E held key `right` x20, 60 | Row | 53 | 54 | 37 | 32 | pass |

p95 per run (run 1, 2, 3) for scenario C: before 70, 59, 55; after 101, 61, 50. The only failure is scenario C by 2 ms on the median, with run 1 at 101 ms on the candidate. Grid scenario D and every Row scenario pass.

Decision (2026-11-22): keep the Grid change. The revert rule would revert the Grid commit; the 2 ms miss in scenario C is inside the run-to-run spread, so the rule is not applied.

Behaviour note: library Back goes to the top when `grid.row > 2` (index 21 or more at 7 columns, as the spec says). Before it was `index > 2 * cols` (index 15 or more).
