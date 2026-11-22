# 12: JSDoc types

Status: ready-for-agent
Blocked by: `project/bugs/issues/01-login-poll-signs-in-again.md`, `project/bugs/issues/02-detail-stale-season-response.md`
Parent: `project/refactor/spec.md` (slice 1)
Design: `project/refactor/issues/07-jsdoc-types-setup.md`

## What to build

`check.sh` type-checks all of `app/js` with `tsc` and fails on any error. The slice fixes the 59 non-strict errors and adds the config, the globals file and the `Screen` type. After it, every later slice writes the JSDoc types of its own module and keeps `tsc` at zero errors.

Read spec section 1 for the files, the `jsconfig.json` settings and the error fixes. `strict` stays `false` on purpose. Do not edit `app/js/vendor/qrcode.js`.

The slice declares `hubId` and `y` on `Row`, and `ambience` as an optional field on `Screen`. Ticket 17 only checks the `Row` fields are still declared. Ticket 13 makes the router use `ambience`.

## Acceptance criteria

- [ ] The two bug tickets are done, and their tests pass.
- [ ] `./scripts/dev.sh tsc -p jsconfig.json --pretty false` reports zero errors.
- [ ] `check.sh` runs `tsc` after the esbuild step and fails when `tsc` fails.
- [ ] Check once: add a deliberate type error, see `check.sh` fail on the new step, remove it.
- [ ] `build.sh` leaves no `*.d.ts` file in `build/app`.
- [ ] `Dockerfile` pins TypeScript 7.0.2.
- [ ] `types/globals.d.ts` declares `__DEV__`, `__DEV_HOST__`, `__DEV_PLEX_URL__`, `__VERSION__`, `webapis`, `tizen` and the `Window` extras `__ss`, `__bench`, `__css`.
- [ ] `types/screen.d.ts` declares `Screen` with optional `ambience`, `onKey`, `onShow`, `onHide`, `destroy`.
- [ ] `Row` declares `hubId` and `y`.
- [ ] `./scripts/dev.sh ./scripts/check.sh` passes.
- [ ] The existing unit tests pass, including `test/images.test.mjs`, `test/input.test.mjs` and `test/subtitles.test.mjs`.
