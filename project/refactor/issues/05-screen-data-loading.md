# Screen data loading: one module or none

Type: grilling
Status: open
Blocked by: none

## Question

Does the stale-response rule need its own module (deepening candidate 5)? Read `notes/architecture-deepening.md` candidate 5. Screens use an `alive` flag (login, detail), a generation counter (library, search) and a timestamp (home). Apply the deletion test: if deleting the module only moves a few lines back to callers, skip it and say so. If it stays, give the interface (likely one function), the screens that adopt it, and the tests. Cache invalidation (`session.server.invalidate()`) is in question too. The open bug "Detail screen can apply a stale season response" is fixed first; the slice keeps its test green.

Record the spec fields in the answer, or the decision to skip.
