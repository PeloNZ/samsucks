# 01: Chromium 56 spike

Status: ready-for-agent
Type: prototype
Blocked by: None (can start immediately)
Parent: `project/frontend-testing/spec.md`

## Question

Does a Chromium 56 build run in the dev container, and can Node drive it over page-level CDP?

## What to do

1. In the dev container, download `https://storage.googleapis.com/chromium-browser-snapshots/Linux_x64/433062/chrome-linux.zip` into a new empty directory. Unzip it there.
2. Record `chrome --version`. If it is not 56.x, list neighbouring snapshots and pick one that is.
3. Run it. Record each missing shared library and the `apt` package that fixes it (for example `libgconf-2-4`).
4. Start it under `xvfb-run` with `--no-sandbox --remote-debugging-port=9333 about:blank`.
5. With Node 22: read `http://localhost:9333/json`, open the page `webSocketDebuggerUrl` with `WebSocket`, call `Runtime.evaluate` with `navigator.userAgent`, and call `Page.captureScreenshot`.
6. Serve `build/app` (a `--dev` build) and load it. Record any console error or exception.
7. Check on the Apple Silicon host (amd64 emulation) and, if possible, on the CI runner.

## Fallback

If the binary does not run on Ubuntu 22.04, run tier 2 in a second compose service on an Ubuntu 16.04 amd64 base. If CDP does not work, use ChromeDriver 2.27.

## Acceptance criteria

- [ ] The pinned snapshot build position and its `--version` output are in `## Answer`.
- [ ] The exact `apt` package list and launch command are in `## Answer`.
- [ ] `/json`, `Runtime.evaluate` and `Page.captureScreenshot` each work or have a recorded failure.
- [ ] `## Answer` says whether the app boots in Chromium 56, with the console output.
- [ ] `## Answer` names the chosen route: Ubuntu 22.04 container, 16.04 service, or ChromeDriver.
- [ ] Test-first does not apply (spike). The report says so.

## Comments
