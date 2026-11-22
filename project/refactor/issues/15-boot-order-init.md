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

## Comments

Done on branch `ticket-15`.

- `check.sh` passes: Biome, esbuild Chromium 56, `tsc` (zero errors), release and dev bundle build, the release-bundle dev-code check, shellcheck, shfmt and all unit tests.
- `boot()` order is in `app/js/app.js`. `connection.restore()` runs before `registerKeys()`, the router and `initInput`, so no screen reads `session` while it is empty.
- No unit test covers `boot()`: it needs the whole DOM, and ES module exports cannot be spied on. The order is checked by reading the code and by the bundle build.
- Not run: the app boot on the desktop build (`./scripts/web.sh`, needs a Plex account to pass login), the release build on the TV, and the 401-to-login path against a real server. The dispatcher runs the TV steps. `test/login.test.mjs` covers the sign-in flow with fakes.
- The Platform-Version header stays `6.5`, as the ticket says.
