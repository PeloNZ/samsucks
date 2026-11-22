# Measure `tsc --checkJs` errors on current code

Type: task
Status: resolved
Blocked by: none

## Question

How many errors does `tsc --checkJs --noEmit` report on `app/js` with `lib: ["ES2017", "DOM"]` and a minimal `jsconfig.json`? Run it in a throwaway copy or the dev container with a pinned `typescript` version; do not commit config. Record the version, the command, the error count total and per file, and the error kinds that dominate. ADR 0002 sets the approach; this task gives the numbers ticket 07 needs.

## Answer

Measured on 2026-11-22 in a throwaway copy of `app/js` (scratchpad, nothing committed). Config: `jsconfig.json` with `checkJs`, `allowJs`, `noEmit`, `target ES2017`, `lib ["ES2017","DOM"]`, `moduleResolution bundler`, `skipLibCheck`, `include app/js/**/*.js`. Command: `tsc -p jsconfig.json --pretty false [--strict false]`.

Versions: TypeScript 7.0.2 (npm `latest`) and 5.9.3 give almost the same counts. TypeScript 7 turns `strict` on by default, so the config must set `strict` on purpose.

| Mode | 7.0.2 | 5.9.3 |
|---|---|---|
| `strict: false` | 60 (59 without vendor) | 63 (62 without vendor) |
| `strict: true` | 790 (613 without vendor) | 789 (612 without vendor) |

`tsc` follows imports, so `exclude` does not skip `app/js/vendor/qrcode.js`: it adds 177 strict errors and 1 non-strict error. The file may not be edited, so ticket 07 must stop `tsc` from checking it (for example a `.d.ts` that declares the module, or a path mapping).

Non-strict, 59 errors without vendor, by file: `plex/server.js` 10, `platform/tizen.js` 10, `app.js` 10, `plex/client.js` 5, `util/log.js` 4, `plex/auth.js` 4, `screens/player.js` 3, `platform/player.js` 3, `dev/remote.js` 3, `screens/settings.js` 2, `screens/search.js` 2, and 1 each in `ui/hud.js`, `screens/home.js`, `screens/detail.js`.

Non-strict, by kind:
- 31 missing global names (TS2304, TS2552, TS2551): `webapis` 10, `__DEV__` 9, `__DEV_HOST__` 4, `__VERSION__` 3, `tizen` 2, `__DEV_PLEX_URL__` 2, 1 typo `isTizen` (twice).
- 15 unknown properties on `window` or an object (TS2339): `__ss`, `__bench`, `__css`, `tizen`.
- About 20 errors come from two option-bag shapes that `tsc` infers from default values: the `request()` options in `plex/client.js` (`{ method, timeout }`, but callers pass `token`, `params`, `body`, `raw`) and the `Server` option bags in `plex/server.js` (`sort`, `maxBitrate`). Two `@typedef` blocks remove them.
- 4 real shape mismatches: `app.js:50` number assigned to string; `screens/detail.js:141` and `screens/search.js:58` `Row` options missing fields; `Row` has no `hubId` or `y` property declared.

Strict, 613 errors without vendor, dominated by implicit `any`: TS7006 parameter 278, TS7005 variable 139, TS7034 29, TS7031 17; possibly null (TS18047) 34. Heaviest files: `screens/player.js` 112, `screens/home.js` 59, `screens/detail.js` 45, `screens/library.js` 44, `plex/server.js` 43, `platform/player.js` 25, `plex/auth.js` 24, `router.js` 21.

Facts for ticket 07:
- A globals `.d.ts` (`__DEV__`, `__DEV_HOST__`, `__DEV_PLEX_URL__`, `__VERSION__`, `webapis`, `tizen`, `Window` extras) clears 31 to 46 non-strict errors.
- Non-strict is reachable with that file plus two typedefs and a few small fixes.
- Strict is a large job: about 420 implicit-any errors, mostly in the screens and `plex/` that tickets 03, 04 and 08 will rewrite.
