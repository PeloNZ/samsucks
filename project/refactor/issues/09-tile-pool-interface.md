# Tile pool under Row and Grid: module interface

Type: grilling
Status: resolved
Blocked by: 03

## Question

What is the interface of the shared tile pool (deepening candidate 4)? Read `notes/architecture-deepening.md` candidate 4, the answer on ticket 03, and `ui/row.js`, `ui/grid.js`, `screens/library.js`.

- One pool for Row and Grid: recycle by slot, move the track by `transform`. What does the interface own (total, index, prefetch)?
- `library.js` writes `grid.total` and `grid.index` and reads `cols` and `poolRows`. Which of these leave?
- The Grid constructor calls `onNeed` before `grid` is assigned. Fix it in the interface.
- This is the performance-critical path. Set the `__bench` scenario, the fps and p95 baseline to record, and the limit.
- Which pool logic can be tested without a session or DOM?

Record the spec fields in the answer.


## Answer

Decision: one small pure pool core shared by Row and Grid, and Grid owns its own state. Accepted by the user in round 1 (Q1 to Q6).

### Spec fields

**Files**
- New: `app/js/ui/pool.js` (no imports), `test/pool.test.mjs`.
- Edit: `ui/row.js`, `ui/grid.js`, `screens/library.js`, `screens/home.js` and `screens/search.js` (the `onFocus` shape and `hubId`/`y`), `screens/detail.js` (`onFocus` shape only if it passes one).
- `ui/tile.js` is not edited here; it keeps reading `session.server` (see below).
- `GLOSSARY.md`: Tile pool (added).

**JSDoc interface** (`ui/pool.js`)
```js
/**
 * Slot bookkeeping for a fixed set of recycled slots. Slot = index % size.
 * Allocation-free: callbacks, no arrays per call.
 * @param {number} size
 * @param {{ onAssign(slot: number, index: number): void, onHide(slot: number): void }} cb
 */
export function createPool(size, cb) {
  return {
    /** Show indices first..last-1. onAssign fires only when a slot's index changes;
     *  onHide fires once when a slot leaves the window. */
    show(first, last) {},
    /** Every slot re-assigns on the next show. */
    invalidate() {},
  };
}
/** Pure grid cursor. Returns the next index, or -1 for no move.
 *  Down into a short last row lands on the last item. */
export function gridMove(index, dx, dy, total, cols) {}
```
- Row: slot = tile. Grid: slot = row element (its tiles fill together). Window math (`BEHIND`, `scrollRow`, `firstRow`, `lastRow`) and transforms stay in Row and Grid.

**Grid interface** (`ui/grid.js`)
- Options: `{ cols, kind, top, height, getItem, onFocus(item, index), onSelect(item, index), onNeed(start, end), onWarm(start, end) }`.
- Methods: `reset()` (total 0, index 0, repaint), `setTotal(n)`, `refresh()`, `focusIndex(i)`, `moveRows(n)` (clamped), `move(dx, dy)`, `select()`, `current()`.
- Read-only getters: `index`, `total`, `row` (focused row).
- Grid computes the poster-warm window (the row just past the pool) and calls `onWarm(start, end)`. `library.js` keeps the `isFast()` check and the prefetch call.
- `library.js` stops writing `grid.total` and `grid.index`, and stops reading `grid.cols` and `grid.poolRows`. It uses `reset()`, `moveRows(n)` (jump by 3 rows) and `row` (Back goes to the top when `row > 2`).

**Constructor bug**: the Grid constructor builds the DOM and positions the ring but does not call `onNeed`. The first fill comes from `reset()`, `setTotal()`, `refresh()` or `focusIndex()`. `library.js` drops the `let grid = null` workaround and the `grid &&` guard in `loadPage`.

**Row**
- `onFocus(item, index)`, the same shape as Grid (nothing reads Row's second argument today).
- Declares a `hubId` option and a `y` field (set ad hoc today; `tsc` flags both).
- `setItems` calls `pool.invalidate()` and still resets `tile.item`.

**Image seam**: skipped. `tile.js` keeps reading `session.server` for image URLs. An image-URL function touches every construction site and gains no test, because `createTile` needs DOM fakes either way. This reverses the deferral in ticket "Item presentation: module interface".

**Tests** (`test/pool.test.mjs`; no DOM, no mocks)
- `createPool(5)`: `show(0, 5)` assigns slots 0 to 4 to indices 0 to 4.
- `show(1, 6)` then assigns only slot 0, to index 5.
- Showing the same range twice fires nothing.
- A slot that leaves the range fires `onHide` once.
- `invalidate()` makes every slot re-assign on the next `show`.
- `gridMove`: right at the last column, left at column 0, up from row 0, down from the last row, and `total` 0 all give `-1`; down into a short last row lands on the last item; plain moves give index ±1 or ±cols.
- Row and Grid with tiles are checked by the bench and by hand on the TV, not by unit tests.

**Perf check** (on the scroll path). Dev build on the NU7090, same build type before and after. Before = after the item-presentation slice merges. `__bench` scenarios (keys, gap in ms):
- A home poster row: `right` ×12, 250.
- B home vertical: `down` ×3, `up` ×3, 400.
- C library grid: `down` ×15, 250.
- D library grid: `right` ×6, `down` ×10, 250.
- E held key: `right` ×20, 60.

Record fps, p50, p95 and max for each; 3 runs each, take the median. Limit: p95 not above the baseline median; fps not more than 2 below it. If Row or Grid misses the limit, ship the other and revert that one.

**Size**: M.

**Order**: merges after the item-presentation slice.

**Unblocks**: album, artist and photo grids reuse `Grid`; the library view filter calls `reset()` without touching Grid internals.
