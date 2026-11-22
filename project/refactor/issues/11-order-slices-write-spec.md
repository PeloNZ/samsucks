# Order the slices and write `spec.md`

Type: grilling
Status: resolved
Blocked by: 03, 04, 05, 06, 07, 08, 09, 10

## Question

In what order do the slices merge, and what do they total? Take the spec fields from the answers on tickets 03 to 10 (a skipped slice stays out). Order by dependency and by what unblocks the first feature. Resolve the fog items (event emitter, per-user token, pinned tests). Give each slice a size (S/M/L) and the feature it unblocks. Write `project/refactor/spec.md`. Roadmap ticket "Rank the roadmap" reads the sizes from it.


## Answer

Decision: eight slices, Plex users first. Written to `project/refactor/spec.md`. Accepted by the user in round 1 (Q1 to Q3).

Order, sizes and dependencies (3 S, 4 M, 1 L):
1. JSDoc types (M), none.
2. Ambience restore (S), after 1.
3. Sign-in and connection (M), after 1 and 2.
4. Boot order `init()` (S), after 3.
5. Item presentation (M, perf gate), after 1.
6. Tile pool (M, perf gate), after 5.
7. Playback session and capabilities (L), after 1 and 5.
8. Remove dead `Server.invalidate()` (S), after 1.

Features: Plex users and rating limits wait for slices 1, 2, 3; library view filter for 5, 6; photos for 1, 2, 5, 6; music for 1, 2, 5, 6, 7; playback info panel for 1, 7.

Fog resolved:
- Event emitter: not needed (one consumer each for sign-in and playback); the music slice adds `subscribe` if needed.
- Per-user token: the sign-in slice takes the token as a parameter; storage belongs to the users feature.
- Pinned tests: no pinning slice. Each slice writes its tests test-first from worked examples. Item presentation and tile pool record a `__bench` baseline as their pin. Guards: the two bug tests and the three current test files.

Spec shape: signatures and lists per slice; typedefs and reasoning stay in the ticket answers, linked by name.
