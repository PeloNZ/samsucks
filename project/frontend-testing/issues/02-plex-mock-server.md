# 02: Plex fixture server and e2e build

Status: ready-for-agent
Blocked by: None (can start immediately)
Parent: `project/frontend-testing/spec.md`

## What to build

`e2e/plex-mock.mjs`: a `node:http` server that answers the Plex endpoints boot and Home call, with fixture JSON. A command that builds the dev bundle pointed at it.

Read `app/js/plex/server.js`, `app/js/plex/client.js` and the Home screen first. Serve every endpoint they call on the path to Home, an item screen and Back. Do not serve more.

## Acceptance criteria

- [ ] `node e2e/plex-mock.mjs` listens on `PORT` (default 8791) and prints each request.
- [ ] It serves `/identity`, `/library/sections`, `/hubs`, `/hubs/sections/:id`, `/library/sections/:id/all`, `/library/metadata/:key`, `/library/metadata/:key/children` and `/photo/:/transcode`.
- [ ] Every response has CORS headers, including the preflight (`OPTIONS`) answer.
- [ ] Fixtures come from a real PMS response with identifying titles, paths and tokens removed. At least one movie row and one show row.
- [ ] Unknown paths return 404 and log the path, so a missing fixture shows in the log.
- [ ] `DEV_SKIP_LOGIN=1 PLEX_SERVER_URL=http://localhost:8791 ./scripts/build.sh --dev --out build/e2e` builds, and the bundle contains the mock URL.
- [ ] A `node:test` test starts the server on a free port and checks, through HTTP, that `/identity` returns JSON and an unknown path returns 404. Write it first and watch it fail.
- [ ] `./scripts/dev.sh ./scripts/check.sh` passes (Biome covers `e2e/`).

## Comments
