# 15: Boot order: `init()`

Status: ready-for-agent
Blocked by: 14
Parent: `project/refactor/spec.md` (slice 4)
Design: `project/refactor/issues/10-boot-order-init.md`

## What to build

Modules do no work at import time. `initLog`, `initClient`, `initInput` and `isTizen()` replace it, and `connection.restore()` (from ticket 14) loads the session. Features can then import helpers without starting listeners, and tests need no global fakes.

Read spec section 4 for the signatures, the `boot()` order and the notes. The `X-Plex-Platform-Version: '6.5'` header stays out of scope. The desktop run stays `./scripts/web.sh`.

## Acceptance criteria

- [ ] First, write `test/imports.test.mjs`. It imports every module under `app/js` (except `main.js`, `dev/` and `vendor/`) with no `window`, `document` or `localStorage`, and fails if any import throws. Watch it fail.
- [ ] `initInput({ document, raf })`: before init, `isFast()` is false and `inject()` throws.
- [ ] `initClient({ store, device })`: `clientId()` is a function; before init, `request` and `identity` throw. `plex/auth.js` reads the client ID through the function.
- [ ] `initLog()` installs the dev error handlers; in a release build it is a no-op.
- [ ] `isTizen()` is a function in `platform/tizen.js`; its callers in `app.js` are updated.
- [ ] `boot()` runs in this order: `initLog`, `initClient`, `connection.restore()`, `registerKeys()`, `router.init()`, `initInput({ document })`, then `fitWindow`, HUD and restart listener, dev remote (dev only), `start()`.
- [ ] `test/input.test.mjs` passes a fake document and `raf` to `initInput`; its cases stay.
- [ ] `test/images.test.mjs` drops its `window` and `document` fakes; its cases stay.
- [ ] The app boots on the desktop build and on a release build for the TV, and a 401 still sends the user to login.
- [ ] `tsc -p jsconfig.json` reports zero errors.
- [ ] `./scripts/dev.sh ./scripts/check.sh` passes, including the release-bundle dev-code check.
