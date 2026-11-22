# Refactor spec

Eight slices, in merge order. Each slice is ready to split into one implementation ticket. The design record, the full typedefs and the reasoning for each slice are in the ticket answers under `project/refactor/issues/`; each section links its ticket. This spec changes no code.

All feature work (music, photos, Plex users, rating limits, library filters) waits for the slices it lists in "What each feature needs".

Total: 8 slices: 3 S, 4 M, 1 L.

## Merge order

| # | Slice | Size | Depends on | Perf gate |
|---|---|---|---|---|
| 1 | JSDoc types | M | none | no |
| 2 | Ambience restore in the screen lifecycle | S | 1 | no |
| 3 | Sign-in and connection | M | 1, 2 | no |
| 4 | Boot order: `init()` | S | 3 | no |
| 5 | Item presentation | M | 1 | yes |
| 6 | Tile pool under Row and Grid | M | 5 | yes |
| 7 | Playback session and capabilities | L | 1, 5 | no |
| 8 | Remove dead `Server.invalidate()` | S | 1 | no |

The order reaches Plex users first (slices 1, 2, 3). A dependency is a hard rule; the rest of the order is a choice and the roadmap ranking may change it.

Bug fixes merge before slice 1, outside this spec: `project/bugs/issues/01-login-poll-signs-in-again.md` and `project/bugs/issues/02-detail-stale-season-response.md`. Fix each test-first.

Cross-slice notes:
- Slice 1 declares `hubId` and `y` on `Row`, because it must reach zero `tsc` errors. Slice 6 only checks they are still declared.
- Slice 1 declares `ambience` as an optional field in `types/screen.d.ts`. Slice 2 makes the router use it. So slice 1 does not wait for slice 2.
- Slice 3 adds `connection.restore()` and makes `session.js` a plain object. Slice 4 needs both.
- Every slice writes the JSDoc typedefs of its own module, and `tsc` must pass (from slice 1 on).

## What each feature needs

| Feature | Slices it waits for |
|---|---|
| Plex users and rating limits | 1, 2, 3 |
| Library view filter | 5, 6 |
| Photos | 1, 2, 5, 6 |
| Music | 1, 2, 5, 6, 7 |
| Playback info panel | 1, 7 |

## Guards every slice keeps green

- The login-poll bug test and the detail season-race bug test.
- `test/images.test.mjs`, `test/input.test.mjs`, `test/subtitles.test.mjs` (slice 4 lightens the fakes in the first two; the cases stay).
- From slice 1: `tsc -p jsconfig.json` with zero errors.
- `./scripts/dev.sh ./scripts/check.sh` passes.

Test rule for all slices: write the test first from a worked example, watch it fail, then write the least code. Mock only the Plex server, the clock and the player backend.

---

## 1. JSDoc types

Size M. Depends on: none. Perf gate: none.
Ticket: [JSDoc types: strictness, first files, `.d.ts` layout](issues/07-jsdoc-types-setup.md)

**Files**
- New: `jsconfig.json`, `types/globals.d.ts`, `types/screen.d.ts`, `app/js/vendor/qrcode.d.ts`.
- Edit: `Dockerfile` (`ARG TYPESCRIPT_VERSION=7.0.2`, install with npm), `scripts/check.sh` (new `tsc` step after esbuild), `scripts/build.sh` (drop `*.d.ts` from `build/app`), `app.js`, `plex/client.js`, `plex/server.js`, `screens/detail.js`, `screens/search.js`, `ui/row.js` (error fixes).
- Do not edit `app/js/vendor/qrcode.js`.

**Interface**
- `jsconfig.json`: `checkJs`, `allowJs`, `noEmit`, `strict: false` (set on purpose), `target ES2017`, `lib ["ES2017","DOM"]`, `moduleResolution bundler`, `skipLibCheck`, `include ["app/js","types"]`. Tests are not included. All app files are checked from the first commit.
- `types/globals.d.ts`: `__DEV__`, `__DEV_HOST__`, `__DEV_PLEX_URL__`, `__VERSION__`, `webapis`, `tizen`, `Window` extras `__ss`, `__bench`, `__css`.
- `types/screen.d.ts`: `Screen` = `{ el, ambience?, onKey?, onShow?, onHide?, destroy? }`.
- Gate: `tsc -p jsconfig.json --pretty false`; any error fails `check.sh`. No baseline file.

**Fixes (all 59 non-strict errors)**: 31 missing globals via `globals.d.ts`; about 20 option-bag errors via two typedefs (`request()` options in `plex/client.js`, `Server` options in `plex/server.js`); 4 real mismatches (`app.js:50` number to string; `Row` options in `detail.js` and `search.js`; `Row` `hubId` and `y`); the `isTizen` typo. The 613 strict errors stay (out of scope).

**Tests**: the gate is the test. Check once: add a deliberate type error, see `check.sh` fail on the new step, remove it.

**Unblocks**: type-checked interfaces for every later slice.

## 2. Ambience restore in the screen lifecycle

Size S. Depends on: 1. Perf gate: none (once per navigation).
Ticket: [Ambience restore in the screen lifecycle](issues/06-ambience-restore-lifecycle.md)

**Files**
- Edit: `router.js` (`reveal()` calls `screen.ambience.restore()` when the field exists, then `screen.onShow()`), `ui/backdrop.js` (comment only; `useAmbience` keeps `{ set, restore }`).
- Edit seven screens to drop `ambience.restore()` and return `ambience` in the screen object: `login.js`, the server picker (still in `login.js` until slice 3), `home.js`, `library.js`, `search.js`, `settings.js`, `detail.js`. Remove an `onShow` that held only that call.
- New: `test/router.test.mjs`.

**Interface**: `Screen.ambience?: { restore(): void }`. Order in `reveal()`: show element, `ambience.restore()`, `onShow()`. The player has no handle and is never restored.

**Tests** (`test/router.test.mjs`, fake screens, no DOM): `restore` runs on `push`; runs on `back` for the revealed screen only; a screen without the field is not restored and does not throw; `restore` runs before `onShow`; a hidden screen is not restored. Needs the `window` fakes of `input.test.mjs` until slice 4.

**Unblocks**: new screens (music, photo, users) cannot forget `restore`.

## 3. Sign-in and connection

Size M. Depends on: 1, 2. Perf gate: none.
Ticket: [Sign-in and connection: module interface](issues/04-sign-in-connection-interface.md)

**Files**
- New: `app/js/connection.js`, `app/js/ui/server-picker.js`, `test/connection.test.mjs`.
- Edit: `screens/login.js` (renders statuses; drops the poll, `finish` and `ServerPicker`), `screens/settings.js` (calls `connection.chooseServer`; drops its `login.js` and `plex/auth.js` imports), `app.js` (`verify` calls `connection.reconnect`), `session.js` (plain `{ token, user, server }` object; `signOut` kept).
- `plex/auth.js` stays the fetch adapter.

**Interface**
```js
createConnection({ auth, store, timers }) -> {
  signIn(onStatus) -> { cancel },
  chooseServer(token, onStatus) -> { cancel },   // token is a parameter (room for Plex Home)
  connectTo(token, resource, onStatus),
  reconnect() -> Promise<Server>,
  restore(),                                       // boot: store -> session, no network
}
export const connection = createConnection(/* real deps */)
// Status: code {code, qrUrl} | plex-unreachable | finding-servers | pick {servers}
//       | connecting {name} | no-servers | failed {message} | done   ('failed' and 'done' are final)
ServerPicker({ servers, onPick(resource), status })   // ui/server-picker.js, pure UI
```
Only `connection.js` writes `session`. No emitter: callers react to `done` (login goes home; settings fires `samsucks:restart`). `verify()` keeps 401 then `signOut` then login.

**Tests** (`test/connection.test.mjs`; fake `auth`, in-memory `store`, fake clock): approved PIN gives `code`, `finding-servers`, `connecting`, `done`; PIN expiry gives a second `code`; one server connects without a pick; several give `pick`; none gives `no-servers`; connect error gives `failed` and `checkPin` is not called again; `cancel()` stops polling; plex.tv down gives `plex-unreachable` then recovery; `reconnect` keeps the same server id, else the first, else throws; `restore` fills `session` from the store.

**Unblocks**: Plex Home user switching and a tested 401 path.

## 4. Boot order: `init()`

Size S. Depends on: 3. Perf gate: none.
Ticket: [Boot order: which modules get `init()`](issues/10-boot-order-init.md)

**Files**
- Edit: `input.js`, `plex/client.js`, `plex/auth.js` (reads the client ID through a function), `util/log.js`, `platform/tizen.js` and its callers in `app.js`, `app.js`, `test/input.test.mjs`, `test/images.test.mjs`.
- New: `test/imports.test.mjs`.

**Interface**
```js
initInput({ document, raf })      // input.js; before init: isFast() false, inject() throws
initClient({ store, device })     // plex/client.js; clientId() is a function; before init: request/identity throw
initLog()                          // util/log.js; dev error handlers, release no-op
isTizen()                          // platform/tizen.js; was a constant
```
`boot()` order: `initLog`, `initClient({ store, device: deviceInfo() })`, `connection.restore()`, `registerKeys()`, `router.init()`, `initInput({ document })`, then `fitWindow`, HUD and restart listener, dev remote (dev only), `start()`.

**Tests**: `test/imports.test.mjs` imports every module under `app/js` (except `main.js`, `dev/`, `vendor/`) with no `window`, `document` or `localStorage`, and fails if any import throws. `input.test.mjs` passes a fake document and `raf` to `initInput`. `images.test.mjs` drops its `window` and `document` fakes.

**Notes**: unbundled `app/` does not run today (needs build globals); the desktop run stays `./scripts/web.sh`. The `X-Plex-Platform-Version: '6.5'` header stays out of scope.

**Unblocks**: features import helpers without starting listeners; tests with no global fakes.

## 5. Item presentation

Size M. Depends on: 1. Perf gate: yes.
Ticket: [Item presentation: module interface](issues/03-item-presentation-interface.md)

**Files**
- New: `app/js/present.js`, `test/present.test.mjs`.
- Edit: `ui/tile.js` (calls `present`; drops `artFor`, `titleFor`, `subFor`, badge rules), `screens/home.js` (drops `heroArtPath` and `clearLogo`; keeps `slimHub`), `screens/detail.js` (drops its `home.js` import and its own art rule), `screens/library.js` (reads `.meta`), `util/format.js` (drops `metaLine` and `progress`; keeps `duration`, `clock`, `uuid`, `episodeLabel`).

**Interface**
```js
present(item, kind) -> { art, logo, title, subtitle, meta, badge, progress }
// kind: 'poster' | 'wide' | 'grid' | 'episode' | 'hero' | 'detail'
// Pure: no DOM, no session. art and logo are Plex paths. A field a kind does not use is '' or 0.
// TYPES = { episode, season, show, movie } of partial { art, title, subtitle, badge } entries,
// with a default per field. A new type adds one entry.
```
`present(item, 'hero').art` replaces `heroArtPath` in home and detail. One behaviour change: a season in detail uses `grandparentArt`. `tile.js` keeps reading `session.server` for image URLs.

**Tests** (`test/present.test.mjs`, pure, expected values from worked examples): episode in `poster`, `wide` and `episode`; season art and subtitle; show badge (8 episodes, 3 viewed gives `5`; all viewed gives `✓`); movie watched gives `✓`, partly watched gives none; `hero` art for episode and season uses `grandparentArt`; `meta` for episode, show and movie.

**Perf check** (scroll path): `__bench` on the NU7090 for a row scroll and a grid scroll, before and after. No p95 regression. If p95 regresses, `present` writes into a caller-supplied object. This baseline is the pin for the slice.

**Unblocks**: music and photo tiles (one `TYPES` entry each); slices 6 and 7.

## 6. Tile pool under Row and Grid

Size M. Depends on: 5 (its perf baseline is the build after slice 5). Perf gate: yes.
Ticket: [Tile pool under Row and Grid: module interface](issues/09-tile-pool-interface.md)

**Files**
- New: `app/js/ui/pool.js` (no imports), `test/pool.test.mjs`.
- Edit: `ui/row.js`, `ui/grid.js`, `screens/library.js`, `screens/home.js` and `screens/search.js` (the `onFocus` shape), `screens/detail.js` (only if it passes `onFocus`).
- `ui/tile.js` is not edited here.

**Interface**
```js
createPool(size, { onAssign(slot, index), onHide(slot) }) -> { show(first, last), invalidate() }
gridMove(index, dx, dy, total, cols) -> next index | -1
// Grid options: { cols, kind, top, height, getItem, onFocus(item, index), onSelect, onNeed(start, end), onWarm(start, end) }
// Grid methods: reset(), setTotal(n), refresh(), focusIndex(i), moveRows(n), move(dx, dy), select(), current()
// Grid getters: index, total, row
```
Grid computes the poster-warm window and calls `onWarm`. `library.js` stops writing `grid.total` and `grid.index` and stops reading `grid.cols` and `grid.poolRows`. The Grid constructor does not call `onNeed`; the first fill comes from `reset()`, `setTotal()`, `refresh()` or `focusIndex()`. Row and Grid both use `onFocus(item, index)`. `Row` keeps `hubId` and `y` declared (from slice 1). Image seam skipped.

**Tests** (`test/pool.test.mjs`, no DOM, no mocks): `show(0,5)` on size 5 assigns slots 0 to 4; `show(1,6)` assigns only slot 0 to index 5; the same range twice fires nothing; a slot leaving the range fires `onHide` once; `invalidate()` re-assigns every slot on the next `show`; `gridMove` returns `-1` for right at the last column, left at column 0, up from row 0, down from the last row and `total` 0; down into a short last row lands on the last item; plain moves give index ±1 or ±cols.

**Perf check** (scroll path): dev build on the NU7090, same build type before and after. Scenarios (keys, gap in ms): A home poster row `right` ×12, 250; B home vertical `down` ×3, `up` ×3, 400; C library grid `down` ×15, 250; D library grid `right` ×6, `down` ×10, 250; E held key `right` ×20, 60. Record fps, p50, p95, max; 3 runs each, take the median. Limit: p95 not above the baseline median; fps not more than 2 below. If Row or Grid misses the limit, ship the other and revert that one.

**Unblocks**: album, artist and photo grids reuse `Grid`; the library view filter calls `reset()`.

## 7. Playback session and capabilities

Size L. Depends on: 1, 5. Perf gate: none (not the scroll path; compare the `playing after Nms` log).
Ticket: [Playback session: module interface and capabilities table](issues/08-playback-session-interface.md)

**Files**
- New: `app/js/playback/policy.js`, `app/js/playback/session.js`, `app/js/platform/capabilities.js`, `test/policy.test.mjs`, `test/session.test.mjs`.
- Edit: `screens/player.js` (view only; drops `DIRECT`, `decideMode`, `open`, `applyTracks`, `syncSidecar`, seek commit, `choose` logic, `report`, `nextEpisode`, `cleanSubtitle`, and the `plex/client` import), `plex/server.js` (adds `startTranscode` and `sidecarText`).
- `platform/player.js` is unchanged; its backend interface is the seam.

**Interface**
```js
createPlayback(deps, listener) -> {
  start(item, { offset }), togglePause(), seek(ms), choose({ audio, subtitle }),
  next(), suspend(), resume(), destroy(), state,
}
// deps: { server, createPlayer(listener), caps, timers, id, muteTimeline() }
// listener: onLoaded(state), onTime(position), onBuffering(on), onPause(paused),
//           onSubtitle(text), onEnded(), onError(message)   // onError only after the HLS fallback also failed
decideMode({ media, audioStream, subStream, caps }) -> 'direct' | 'hls'   // policy.js, pure
capabilitiesFor(version) -> caps        // highest table row at or below version
deviceCapabilities() -> caps            // tizen platform.version; unknown or browser gives the 4.0 row
Server.startTranscode(item, opts) -> Promise<url>   // builds start.m3u8, runs /decision, throws on code >= 2000
Server.sidecarText(key) -> Promise<string>
```
The view keeps OSD, the seek-preview ladder, track panel, up-next countdown, error text, key handling, router exit, screen saver and the visibility handler. No event emitter. `destroy()` is the stop call; the session touches no DOM, router or screen.

**Capabilities**: rows 4.0, 5.0, 5.5, 6.0, 6.5. AV1 from 5.5 only; VP9 for 4K only on 4.0 and 5.0; DTS on none; H.264 on all; HEVC on all in MKV, MP4, TS; audio-only list for music (per-year support unverified). A wrong entry is caught by the single HLS fallback.

**Tests**
- `test/policy.test.mjs`: 2018 AV1 gives `hls`; DTS gives `hls`; HEVC in MKV gives `direct` on every year; VP9 1080p on 2018 gives `hls`, 4K gives `direct`; image subtitle gives `hls`; sidecar or embedded text subtitle gives `direct`; no audio stream gives `direct`; `capabilitiesFor('4.0')`, `('6.5')`, `('7.0')` (gets 6.5), `(null)` (gets 4.0).
- `test/session.test.mjs` (fake player, fake server, fake clock): direct start opens `server.url` and seeks to the offset; HLS start calls `startTranscode` with offset and audio id; direct failure falls back once at the current position, a second failure calls `onError`; seek is `player.seek` in direct and a reopen in HLS; timeline sends `playing`, `paused`, `stopped` and repeats every 10 s; `destroy` sends `stopped` once and calls `stopTranscode` only in HLS; audio stream 2 maps to the matching player track; `next()` gives the next episode, the first of the next season or `null`; `choose` remaps without reopen in direct and for an HLS sidecar subtitle, and reopens for an HLS audio change.

**TV checks** (NU7090; need the TV): AVPlay `open` and `prepare`; track index mapping; HLS start; seek time base; the `getCapability(platform.version)` value; the fallback on a file the table wrongly allows (for example AV1). Open items from the codec research stay open: NU7090 tier, `<video>` container support, HLS with copied HEVC on a 2018 set.

**Unblocks**: music playback (reuses the session and the audio-only list); the playback info panel; correct direct play on 2018 and 2019 TVs.

## 8. Remove dead `Server.invalidate()`

Size S. Depends on: 1. Perf gate: none.
Ticket: [Screen data loading: one module or none](issues/05-screen-data-loading.md)

**Files**: `plex/server.js` (remove `invalidate()`), `screens/detail.js` (remove the two `session.server.invalidate()` calls, at the scrobble reload and in `onShow`).

**Why**: only `/library/sections` is cached (`maxAge` 300000), and watch state is not in it. `invalidate()` has no other caller.

**Tests**: none needed (it removes dead code). Existing tests and the detail season-race guard stay green.

**Unblocks**: nothing.

---

## Not built here

- Stale-response module (decided: skip). The detail race is fixed in the bug ticket with local counters.
- Feature registry (ADR 0003: built with the second feature).
- `ctx` object and scoped store; focus zone helper; DOM API deny-list in `check.sh`; smaller review items (B6).
- Strict `tsc` mode: a later effort.
- Shared event emitter: the music slice adds `subscribe` if a mini-player needs a second consumer.
- Per-user token storage and per-user `homeCache` for Plex Home: the users feature builds them.
