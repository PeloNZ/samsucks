# Tile pool under Row and Grid: module interface

Type: grilling
Status: open
Blocked by: 03

## Question

What is the interface of the shared tile pool (deepening candidate 4)? Read `notes/architecture-deepening.md` candidate 4, the answer on ticket 03, and `ui/row.js`, `ui/grid.js`, `screens/library.js`.

- One pool for Row and Grid: recycle by slot, move the track by `transform`. What does the interface own (total, index, prefetch)?
- `library.js` writes `grid.total` and `grid.index` and reads `cols` and `poolRows`. Which of these leave?
- The Grid constructor calls `onNeed` before `grid` is assigned. Fix it in the interface.
- This is the performance-critical path. Set the `__bench` scenario, the fps and p95 baseline to record, and the limit.
- Which pool logic can be tested without a session or DOM?

Record the spec fields in the answer.
