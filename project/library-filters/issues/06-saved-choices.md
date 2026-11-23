# 06: Saved sort and filters per user

Status: ready-for-agent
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
