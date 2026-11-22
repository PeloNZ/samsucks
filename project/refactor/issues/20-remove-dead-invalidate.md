# 20: Remove dead `Server.invalidate()`

Status: ready-for-agent
Blocked by: 12
Parent: `project/refactor/spec.md` (slice 8)
Design: `project/refactor/issues/05-screen-data-loading.md`

## What to build

Delete `Server.invalidate()` and its two calls in the detail screen (the scrobble reload and `onShow`). Only `/library/sections` is cached (`maxAge` 300000), and watch state is not in it, so `invalidate()` does nothing and has no other caller.

Read spec section 8. This removes dead code, so it needs no new test (skipped on purpose).

## Acceptance criteria

- [ ] Find every caller of `invalidate` first. Only the two calls in `screens/detail.js` exist.
- [ ] `invalidate()` is gone from `plex/server.js`, and both calls are gone from `screens/detail.js`.
- [ ] Detail still shows the right watch state after a scrobble and on return from the player.
- [ ] The detail season-race bug test stays green.
- [ ] `tsc -p jsconfig.json` reports zero errors.
- [ ] `./scripts/dev.sh ./scripts/check.sh` passes.
