# 03: Playwright tier on current Chromium

Status: ready-for-agent
Blocked by: 02
Parent: `project/frontend-testing/spec.md`

## What to build

Playwright tests for the built app against the Plex mock, run in the dev container, with a host option for headed debugging.

## Acceptance criteria

- [ ] `e2e/package.json` holds `@playwright/test` at an exact version. The root `package.json` and `app/` gain no dependency.
- [ ] The `Dockerfile` installs Playwright's Chromium and its system libraries at that version, and `npm ci` for `e2e/` works in the image.
- [ ] `e2e/playwright.config.mjs` sets viewport 1920×1080, starts the mock and a static server for `build/e2e` with `webServer`, and keeps trace and screenshot on failure.
- [ ] `E2E_HOST=1` switches to `channel: 'chrome'`, headed.
- [ ] A shared fixture fails a test on any `console.error` or uncaught exception.
- [ ] Test 1: boot reaches Home (waits for the one `location.reload()` that `start()` does with `DEV_SKIP_LOGIN`).
- [ ] Test 2: Right moves focus along a row. Check `window.__ss.router` or the focused element's position.
- [ ] Test 3: Enter on a tile opens an item screen.
- [ ] Test 4: Back (Escape) returns to Home.
- [ ] Write one test at a time, each failing first. After tests 1 to 4 pass, break the app on purpose (for example, throw in boot) and confirm test 1 fails. Revert.
- [ ] `cd e2e && npx playwright test` passes in the dev container.

## Comments
