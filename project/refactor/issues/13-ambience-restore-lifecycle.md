# 13: Ambience restore in the screen lifecycle

Status: ready-for-agent
Blocked by: 12
Parent: `project/refactor/spec.md` (slice 2)
Design: `project/refactor/issues/06-ambience-restore-lifecycle.md`

## What to build

The router restores a screen's ambience when the screen is revealed. A screen declares `ambience` once and never calls `restore()` itself. New screens (music, photo, users) cannot forget it.

Read spec section 2. Order in `reveal()`: show the element, `ambience.restore()`, `onShow()`. The player has no handle and is never restored. `useAmbience` in `ui/backdrop.js` keeps `{ set, restore }`.

## Acceptance criteria

- [ ] First, write `test/router.test.mjs` with fake screens and watch it fail. Cases:
  - [ ] `restore` runs on `push`.
  - [ ] `restore` runs on `back` for the revealed screen only.
  - [ ] A screen without `ambience` is not restored and does not throw.
  - [ ] `restore` runs before `onShow`.
  - [ ] A hidden screen is not restored.
- [ ] The router calls `screen.ambience.restore()` when the field exists, then `onShow()`.
- [ ] The seven screens (`login.js`, the server picker, `home.js`, `library.js`, `search.js`, `settings.js`, `detail.js`) drop their own `ambience.restore()` call and return `ambience` in the screen object. An `onShow` that held only that call is removed.
- [ ] Background restore on Back looks the same as before on the dev TV or in the desktop build: Home, Library, Detail, Settings.
- [ ] `tsc -p jsconfig.json` reports zero errors.
- [ ] The login-poll bug test and the detail season-race bug test stay green.
- [ ] `./scripts/dev.sh ./scripts/check.sh` passes.
