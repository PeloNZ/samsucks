# Boot order: which modules get `init()`

Type: grilling
Status: resolved
Blocked by: 04

## Question

Which modules replace import-time work with `init()` (review A2), and in what order does `app.js` `boot()` call them? Read review A2, the answer on ticket 04, and these import-time effects: `input.js` (`keydown` listeners), `session.js` (reads `localStorage`), `plex/client.js` (client ID), `util/log.js` (error handlers). Does each module export `init()` or a factory? Which tests lose their global fakes? How does the desktop run of unbundled `app/` keep working?

Record the spec fields in the answer.


## Answer

Decision: modules that act at import move that work into `init` functions, called from `boot()` in a fixed order. Accepted by the user in round 1 (Q1 to Q4).

### Spec fields

**Import-time work today**
- `input.js`: reads `document.documentElement`; adds `keydown` and `keyup` listeners.
- `plex/client.js`: reads or creates the client ID in the store; calls `deviceInfo()`.
- `session.js`: reads `token`, `user` and `server` from the store; builds a `Server`.
- `platform/tizen.js`: `isTizen` reads `window.tizen`.
- `util/log.js`: adds `error` and `unhandledrejection` handlers (dev builds only).

**Files**
- Edit: `input.js`, `plex/client.js`, `plex/auth.js` (reads the client ID through a function), `util/log.js`, `platform/tizen.js` (and its callers in `app.js`), `app.js`, `test/input.test.mjs`, `test/images.test.mjs`.
- `session.js` and the new `connection.restore()` belong to the sign-in slice (ticket "Sign-in and connection: module interface"). This slice merges after it.
- New: `test/imports.test.mjs`.

**Interface per module** (singletons use `init(deps)` with module state, not factories: plain function imports are used in many modules, and threading instances through them is the out-of-scope `ctx` object)
```js
// input.js
/** @param {{ document: Document, raf?: (cb: FrameRequestCallback) => number }} deps */
export function initInput({ document, raf }) {}
// Before init: isFast() returns false; inject() throws 'input not initialised'.

// plex/client.js
/** Creates and saves the client ID if missing; reads device info. */
/** @param {{ store, device: { platform: string, model: string, name: string } }} deps */
export function initClient({ store, device }) {}
export function clientId() {}   // was a live binding
// Before init: request(), identity() and clientId() throw 'client not initialised'.

// util/log.js
export function initLog() {}    // dev builds: error and unhandledrejection handlers; release: no-op

// platform/tizen.js
export function isTizen() {}    // was a constant read at import

// connection.js (sign-in slice)
connection.restore()            // reads token, user, server from the store into session; no network
// session.js is a plain { token, user, server } object with no import-time work.
```

**Boot order** (`app.js` `boot()`)
1. `initLog()`: later failures are captured.
2. `initClient({ store, device: deviceInfo() })`: the client ID exists before any request.
3. `connection.restore()`: session from the store.
4. `registerKeys()`.
5. `router.init(...)`: the router sets its key handler.
6. `initInput({ document })`: keys arrive only after the handler exists.
7. `fitWindow`, HUD and the `samsucks:restart` listener, as today.
8. Dev remote import (dev builds only).
9. `start()`.

**Tests**
- New `test/imports.test.mjs`: with no `window`, `document` or `localStorage` globals (only the build globals from `test/setup.mjs`), dynamically import every module under `app/js` except `main.js`, `dev/` and `vendor/`. It fails if any import throws. This guard keeps import-time work from coming back.
- `test/input.test.mjs` passes a fake document and `raf` to `initInput` and drops its `globalThis` edits.
- `test/images.test.mjs` drops its `window` and `document` fakes; it keeps its `Image` fake.
- A test that needs the client calls `initClient({ store: <in-memory store>, device: <fixed object> })`.

**Desktop run**: unbundled `app/` does not run today (it needs the build globals), so nothing changes. The desktop run stays `./scripts/web.sh` with the bundle, and `boot()` order is the same there.

**Out of scope here**: the `X-Plex-Platform-Version: '6.5'` header (review B6).

**Perf check**: none. Not on the scroll path; input dispatch is unchanged.

**Size**: S.

**Order**: after the sign-in slice (it adds `connection.restore()`).

**Unblocks**: features import helpers without starting listeners; tests run with no global fakes.
