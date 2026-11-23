# 06: Saved sort and filters per user

Status: resolved
Blocked by: 05
Parent: `project/library-filters/spec.md`

## What to build

The library remembers the sort field, direction and filters for each Home user, server and section on the TV. The state is read when the library opens and written when it changes, so it survives leaving the library and restarting the app. A switch of user reads that user's entry. Sign-out removes every entry through one prefix clear, in the style of the Home cache.

A saved value that the server no longer lists (a removed genre or collection) is dropped when the lists load, so the grid is not empty for a reason the viewer cannot see. A section with no saved entry opens with its default state.

## Acceptance criteria

- [ ] Screen test: a change is written under the key for the active user, server and section.
- [ ] A second Home user opening the same library reads their own state, not the first user's.
- [ ] Re-opening the library applies the saved sort, direction and filters on the first items request.
- [ ] Sign-out removes every saved entry.
- [ ] A saved genre missing from the loaded list is dropped and the grid reloads once.
- [ ] Storage that throws or is full leaves the library working with the default state.
- [ ] `./scripts/dev.sh ./scripts/check.sh` passes.

## Answer

The library saves sort, direction and filters under `viewKey` (user, server, section) when they change, and reads them when the screen is created, so the first items request carries them. `session.signOut()` clears every entry with `store.removeAll(VIEW_KEY_PREFIX)`. A saved value the server no longer lists is dropped when the lists load, with one reload. A malformed or stale saved shape falls back to the default. Tests: `test/library.test.mjs` (7 new); `ui-check library` 36 PASS. Branch `dev-lf-06-saved-choices`, tip a66cb69.

Not proven red: throwing or full storage (`util/store.js` already guards it). Not covered: a user switch in `ui-check` (unit test only); no test asserts a user switch keeps the entries. The key is computed when the screen is created.
