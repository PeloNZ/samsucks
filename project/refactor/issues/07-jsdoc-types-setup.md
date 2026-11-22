# JSDoc types: strictness, first files, `.d.ts` layout

Type: grilling
Status: resolved
Blocked by: 01

## Question

How does ADR 0002 become a slice? Read ADR 0002 and the answer on ticket 01 (error counts).

- `jsconfig.json` strictness: `checkJs` only, or `strict`? Per-file `// @ts-check` first, or all files?
- Where do `.d.ts` files live (screen contract, Tizen and build globals)?
- Pin `typescript` in the `Dockerfile`. Add a `check.sh` step. Does the step fail on any error, or on new errors only?
- Which new interfaces from tickets 03, 04 and 08 get types first?
- Which existing errors does the slice fix, and which does it leave?

Record the spec fields in the answer.


## Answer

Decision: non-strict `checkJs` over the whole app, a hard gate, types in a root `types/` dir. Accepted by the user in round 1 (Q1 to Q4).

### Spec fields

**Files**
- New: `jsconfig.json`, `types/globals.d.ts`, `types/screen.d.ts`, `app/js/vendor/qrcode.d.ts`.
- Edit: `Dockerfile` (`ARG TYPESCRIPT_VERSION=7.0.2`, installed with npm), `scripts/check.sh` (new step after esbuild), `scripts/build.sh` (drop `*.d.ts` from `build/app`), `app.js`, `plex/client.js`, `plex/server.js`, `screens/detail.js`, `screens/search.js`, `ui/row.js` (error fixes below).
- No edit to `app/js/vendor/qrcode.js`.

**Config** (`jsconfig.json`): `checkJs`, `allowJs`, `noEmit`, `strict: false` (set on purpose: TypeScript 7 defaults `strict` to on), `target ES2017`, `lib ["ES2017","DOM"]`, `moduleResolution bundler`, `skipLibCheck`, `include ["app/js", "types"]`. Tests are not included. All app files are checked from the first commit; there is no per-file `// @ts-check` rollout.

**Layout**
- `types/globals.d.ts`: `__DEV__`, `__DEV_HOST__`, `__DEV_PLEX_URL__`, `__VERSION__`, `webapis`, `tizen`, and `Window` extras `__ss`, `__bench`, `__css`.
- `types/screen.d.ts`: the `Screen` contract (`el`, `ambience?`, `onKey?`, `onShow?`, `onHide?`, `destroy?`), as written in the ambience ticket's answer.
- `app/js/vendor/qrcode.d.ts`: a sibling declaration. TypeScript resolves it before `qrcode.js`, so the vendor file is not checked and not edited. `tsc` ignores `exclude` for imported files, which is why ticket 01 saw its errors.
- `types/` sits outside `app/`, so `build.sh` does not copy it. The vendor `.d.ts` is the one exception, so `build.sh` removes `*.d.ts` from `build/app`.

**Gate**: `scripts/check.sh` runs `tsc -p jsconfig.json --pretty false` after the esbuild step and fails on any error. No baseline file.

**Existing errors the slice fixes** (all 59 non-strict, from ticket 01)
- 31 missing globals: cleared by `types/globals.d.ts`.
- About 20 option-bag errors: two `@typedef` blocks, one for `request()` options in `plex/client.js` (`method`, `timeout`, `token`, `params`, `body`, `raw`) and one for the `Server` option bags in `plex/server.js` (`sort`, `maxBitrate`, and the rest).
- 4 real mismatches: `app.js:50` number assigned to string; `Row` options missing fields in `screens/detail.js:141` and `screens/search.js:58`; `Row` has no declared `hubId` or `y`.
- The `isTizen` typo (two errors).
- Left alone: the 613 strict errors. Strict mode is out of scope for this map.

**Typedefs of later slices**: each slice writes the JSDoc typedefs of its own module when it builds it (`Presentation` and `PresentKind` in `present.js`; `Status`, `OnStatus` and `Flow` in `connection.js`; the playback typedefs in the playback session slice). No shared `Item` typedef now.

**Tests**: the gate is the test. Verify once by adding a deliberate type error and seeing `./scripts/dev.sh ./scripts/check.sh` fail on the new step, then remove it. `tsc` cannot flag DOM APIs newer than Chromium 56; the deny-list is out of scope (review B3).

**Perf check**: none. No runtime code changes except the `Row` option fixes.

**Size**: M.

**Unblocks**: type-checked interfaces for every later slice. It should merge first, so each new module is checked from its first commit.
