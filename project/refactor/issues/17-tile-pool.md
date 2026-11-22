# 17: Tile pool under Row and Grid

Status: ready-for-agent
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
