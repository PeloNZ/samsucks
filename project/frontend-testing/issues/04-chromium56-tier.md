# 04: Chromium 56 tier (raw CDP)

Status: ready-for-agent
Blocked by: 01, 02
Parent: `project/frontend-testing/spec.md`

## What to build

A smoke test that loads the built app in Chromium 56 and fails on any runtime error. Use the route that ticket 01 chose.

## What this tier proves

The Chromium 56 JS API and CSS floor. It does not prove Samsung's browser fork, `webapis`, AVPlay, TV speed or ARM behaviour. Put this in the test file header.

## Acceptance criteria

- [ ] The `Dockerfile` (or the service from ticket 01) installs the pinned snapshot, `xvfb` and the libraries from ticket 01's answer.
- [ ] `e2e/cdp56.mjs` offers `launch`, `navigate`, `eval`, `key`, `screenshot`, `close`, and records console errors and exceptions. It uses Node 22 `WebSocket`, with no npm package.
- [ ] A `node:test` test for `cdp56.mjs` against a small local page checks `eval` returns a value and a thrown error is recorded. Write it first and watch it fail.
- [ ] `e2e/chromium56.test.mjs` loads `build/e2e` against the Plex mock and fails on any exception or `console.error`.
- [ ] It presses Down and Right through `Input.dispatchKeyEvent` and checks focus moved.
- [ ] It saves a screenshot to `build/e2e-results/`.
- [ ] Check that the tier catches the fault it exists for: add `new ResizeObserver(() => {})` (absent in Chromium 56) to the bundle entry, confirm the test fails, then revert.
- [ ] `node --test e2e/chromium56.test.mjs` passes in the container.

## Comments
