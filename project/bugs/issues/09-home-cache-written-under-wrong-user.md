# A slow Home load can write one user's titles into another user's Home cache

Status: resolved
Category: bug
Source: `/code-review medium` of branch `dev-filter-order-bug` (2026-11-24); confirmed by reading the code, not reproduced

## Agent brief
**Problem:** `load()` in `app/js/screens/home.js:222-235` takes `const server = session.server` before its awaits. After the awaits it calls `writeHomeCache(session, …)` with the global `session`. `keyFor` in `app/js/util/home-cache.js:8-11` builds the key from `session.userId` and `session.server.id` at that moment. When the viewer switches Home user while a load is running, `connection` has already changed `session.userId` and `session.server`. The old load then writes user A's hubs under user B's key. `home-cache.js` says "a switch never paints another user's titles"; this breaks that rule on B's next launch.

**Not yet checked:** the order of events in a switch (`connection.switchUser`, then `nav.showUsers` or a new Home). The late write is possible whenever the old load finishes after `session` changed. Confirm this in the test.

**Required behaviour:**
- The key for the write comes from the user and server that the load started with, not from `session` at write time.
- A load that finishes after a user switch leaves the new user's Home cache entry unchanged.
- A load with no switch still writes its own entry as today.

**Simplest fix:** in `load()`, copy `{ userId: session.userId, server }` before the awaits and pass that object to `writeHomeCache`. `keyFor` already reads only `userId` and `server`. Do not add a guard in each caller; the shared function stays as it is.

**Acceptance:**
- A failing test first. `screens/home.js` has no test today, so the test may use a small fake DOM (as `test/library.test.mjs`) or move the write into a function that a plain test can call. Start a load with a slow fake server, change `session.userId` and `session.server` before the answer lands, let the answer land, then assert the new user's `homeCache.<userId>.<serverId>` key is unchanged and the old user's key holds the answer. Watch it fail for the reason above.
- If the Home screen has a `destroy` hook, check whether the late `buildNav` and `setHubs` run on a screen that has left the stack. Note the result in the ticket's Answer. Do not widen the fix unless the check shows a bug.
- `tsc -p jsconfig.json` reports zero errors.
- `./scripts/dev.sh ./scripts/check.sh` passes.

## Answer

`load()` in `app/js/screens/home.js` copies `{ userId: session.userId, server }` before its awaits and passes that to `writeHomeCache`, so a late load writes under the user and server it started with. `home-cache.js` takes an `owner` (`{ userId, server }`); its logic is unchanged. Test: `test/home.test.mjs`.

`destroy` hook check: `HomeScreen` has no `destroy` or `onHide` hook, so `router.destroy` only removes the element. A late load still runs `buildNav` and `setHubs` on a screen that has left the stack. The DOM writes go to a detached element. Two side effects are real: `showHero` sets the shared ambience colours from the old user's hub, and it builds image URLs from the new `session.server`. Not fixed here; see ticket 11.
