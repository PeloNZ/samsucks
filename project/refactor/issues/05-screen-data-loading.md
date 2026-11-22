# Screen data loading: one module or none

Type: grilling
Status: resolved
Blocked by: none

## Question

Does the stale-response rule need its own module (deepening candidate 5)? Read `notes/architecture-deepening.md` candidate 5. Screens use an `alive` flag (login, detail), a generation counter (library, search) and a timestamp (home). Apply the deletion test: if deleting the module only moves a few lines back to callers, skip it and say so. If it stays, give the interface (likely one function), the screens that adopt it, and the tests. Cache invalidation (`session.server.invalidate()`) is in question too. The open bug "Detail screen can apply a stale season response" is fixed first; the slice keeps its test green.

Record the spec fields in the answer, or the decision to skip.


## Answer

Decision: skip the module. Accepted by the user in round 1 (Q1 to Q4).

### Why (deletion test)
- A shared helper would be about 6 lines. Without it, each site keeps 2 to 3 lines of counter. Deleting the module moves a few lines back to callers, so it is a pass-through.
- The three guards are not one rule. Library's `generation` is an epoch: many pages are in flight and all stay valid until `reload()`. Search (`run`) and detail (`load`, `loadEpisodes`) want latest-request-wins. Login's `alive` and timer move into `connection.js` (ticket "Sign-in and connection: module interface"). Player's `alive` guards the screen lifecycle, not data.

### Spec fields

**Slice**: none. No file, interface or test is added for a stale-response module.

**Detail race** (stays in the bug ticket "Detail screen can apply a stale season response", fixed first, outside this map)
- Local counters in `screens/detail.js`: one for `load()`, one for `loadEpisodes()`. A result applies only when `alive` and its counter is the latest.
- Test: fake `session.server.children` with a slow first response and a fast second; assert the last request wins. It needs small DOM fakes for `DetailScreen`. Later slices (item presentation, boot order) keep it green.

**Home**: keeps the `loadedAt` 5 s timestamp and gets no guard. Overlapping loads both return full lists. Noted, not fixed.

**Cache invalidation**: `Server.get` caches only `/library/sections` (`maxAge` 300000, `plex/server.js:53`). Watch state is not in it. The two `session.server.invalidate()` calls in `screens/detail.js` (lines 198 and 226) change nothing for detail data, and `invalidate()` has no other caller. One small cleanup for ticket "Order the slices and write spec.md" to place: remove both calls and the `invalidate()` method. Size S. Test: none needed (it removes dead code); the existing tests stay green. Perf check: none.

**Unblocks**: nothing. It removes no gate.
