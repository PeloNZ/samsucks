# 03: Main Home top bar: no server name, no Home item

Status: ready-for-agent
Blocked by: None (can start immediately)

## What to build

The main Home top bar no longer shows the server name and no longer has a Home item. Focus enters the top bar on the first library. This makes room for the chip (ticket 11) and the Music library (ticket 04). A user opens Home and sees only the libraries and the search and settings controls that exist today, with focus on the first library.

Spec: `project/music/spec.md` (Decisions Q6, Main Home).

## Acceptance criteria

- [ ] Tests are written and seen failing first. A test that builds the top bar checks: no server name, no Home item, first focus on the first library.
- [ ] Back from a library still returns to the main Home.
- [ ] The `users` and `home` ui-check scenarios (or their tests) still pass.
- [ ] Every new web API and CSS feature works in Chromium 56.
- [ ] `tsc -p jsconfig.json` has zero errors; `./scripts/dev.sh ./scripts/check.sh` passes.
