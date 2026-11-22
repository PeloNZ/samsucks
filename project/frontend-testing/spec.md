# Front-end browser tests

Status: ready-for-agent

## Problem Statement

Unit tests cover pure modules. Nothing runs the built app in a browser. Two kinds of fault reach the TV untested:

1. A UI flow breaks: boot, Home, row and grid navigation, opening an item, Back.
2. A web API or CSS feature that Chromium 56 (Tizen 4.0) lacks enters the bundle. esbuild lowers syntax to `chrome56` but adds no polyfills, and `check.sh` checks syntax only.

## Findings (checked 2026-11-22)

- Playwright cannot drive Chromium 56. The M56 DevTools protocol (tag `56.0.2924.87`, protocol 1.2) has `Target.setAutoAttach` with no `flatten` option, no `sessionId`, and no `Fetch` domain. Playwright needs flat sessions.
- Chromium 56 page-level CDP has what a smoke test needs: `Page.navigate`, `Page.captureScreenshot`, `Page.addScriptToEvaluateOnLoad`, `Input.dispatchKeyEvent`, `Runtime.evaluate`. Node 22 has a built-in `WebSocket`, so a client needs no npm package.
- Chromium 56 cannot intercept requests. Plex must be a real local fixture server. Both tiers use the same server.
- Chromium snapshot `Linux_x64/433062` (near the M56 branch) has `chrome-linux.zip` (87 MB) in `chromium-browser-snapshots`. Not yet checked: its exact version string, and whether it runs in the Ubuntu 22.04 amd64 container. Ticket 01 settles both.
- Chromium 56 has no Linux headless mode (headless came in M59). It runs under Xvfb.
- ChromeDriver 2.27 (Chrome 54–56) still downloads. It is the fallback driver if raw CDP is not enough.
- Desktop Chromium 56 proves the JS API and CSS floor only. It does not prove Samsung's browser fork, `webapis`, AVPlay, TV speed or ARM behaviour. The TV is ARM (armv7l); CPU type does not change which web features exist.
- No tier attaches to the real TV. Chrome DevTools cannot attach to a retail TV. `tools/devserver.mjs` and `tools/tveval.sh` stay the on-TV route.
- A dev build with `DEV_SKIP_LOGIN=1` and `PLEX_SERVER_URL` skips sign-in. `start()` in `app/js/app.js` stores a fake session, then calls `location.reload()` once. Tests must wait for that reload. A dev build also exposes `window.__ss = { router, session, nav }`.
- `app/js/app.js` `fitWindow()` zooms the 1920×1080 layout to the window. A 1920×1080 viewport gives zoom 1.

## Requirements

General
- Keep the app free of npm dependencies. Put `@playwright/test` in `e2e/package.json` only, at an exact version.
- Test the built app (`build/e2e`), not `app/`.
- Mock only at the Plex HTTP boundary. Do not mock app modules.
- Do not test playback. AVPlay exists only on the TV.
- Do not call the e2e script from `check.sh`.

Plex fixture server (`e2e/plex-mock.mjs`)
- Use `node:http` only.
- Serve the endpoints that boot and Home call: `/identity`, `/library/sections`, `/hubs`, `/hubs/sections/:id`, `/library/sections/:id/all`, `/library/metadata/:key`, `/library/metadata/:key/children`, `/photo/:/transcode`.
- Send CORS headers. The app and the mock run on different ports.
- Take fixture JSON from a real PMS response. Remove titles, paths and tokens that identify a person or a server.
- Return a small PNG for `/photo/:/transcode`.
- Log each request, so a test run shows which endpoint the app called.

E2e build
- `DEV_SKIP_LOGIN=1 PLEX_SERVER_URL=http://localhost:<mock port> ./scripts/build.sh --dev --out build/e2e`.

Tier 1: Playwright on current Chromium
- Run in the dev container by default. Add Playwright's Chromium and its system libraries to the `Dockerfile`.
- Allow a host run with `E2E_HOST=1`: Playwright `channel: 'chrome'`, headed.
- Set the viewport to 1920×1080.
- Press the desktop keys that `KEYMAP` in `app/js/platform/tizen.js` maps: arrows, Enter, Escape (Back).
- First tests:
  1. Boot reaches Home with no `console.error` and no uncaught exception.
  2. Arrow keys move focus along a row.
  3. Enter on a tile opens an item screen.
  4. Back returns to Home.
- Keep a trace and a screenshot on failure.

Tier 2: Chromium 56 smoke (raw CDP, no Playwright)
- Download the pinned snapshot in the `Dockerfile`. Install `xvfb` and the old shared libraries it needs.
- Start Chromium with `--no-sandbox` and `--remote-debugging-port` under `xvfb-run`.
- `e2e/cdp56.mjs` is a small client on Node `WebSocket`. It connects to the page target from `/json`. It offers `navigate`, `eval`, `key`, `screenshot`, and capture of console errors and exceptions.
- `e2e/chromium56.test.mjs` uses `node:test`. It loads `build/e2e` against the same mock. It fails on any uncaught exception or `console.error`. It presses Down and Right, checks that focus moved, and saves a screenshot.
- State in the test header what this tier proves: the Chromium 56 JS API and CSS floor.

Scripts and CI
- `scripts/e2e.sh` builds `build/e2e`, starts the mock and a static server, runs tier 1, then tier 2, and returns non-zero when a test fails. `--tier 1` and `--tier 2` run one tier.
- Add an `e2e` job to `.github/workflows/check.yml`. It runs `scripts/e2e.sh` in the same image. It uploads Playwright traces when it fails.
- Document the commands in `CLAUDE.md` and the README.

## Out of scope

- Playback, AVPlay and `webapis`.
- Performance measurement (`__bench` on the TV stays the tool).
- Attaching any tool to the real TV.
- Visual regression baselines.

## Tickets

1. `issues/01-chromium56-spike.md`
2. `issues/02-plex-mock-server.md`
3. `issues/03-playwright-tier.md`
4. `issues/04-chromium56-tier.md`
5. `issues/05-e2e-script-and-ci.md`

## Sources

- [Playwright issue: connectOverCDP and newer Chrome](https://github.com/microsoft/playwright/issues/40027)
- [ChromeDriver 2.27 notes in a docker-selenium PR](https://github.com/SeleniumHQ/docker-selenium/pull/384)
- [Samsung Web Inspector](https://developer.samsung.com/tv/develop/getting-started/using-sdk/web-inspector)
- [Chromium 56.0.2924.87 `browser_protocol.json`](https://chromium.googlesource.com/chromium/src/+/refs/tags/56.0.2924.87/third_party/WebKit/Source/core/inspector/browser_protocol.json)
