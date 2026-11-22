# 09: Active user's token on playback, images and logs

Status: ready-for-agent
Blocked by: 02
Parent: `project/users-ratings/spec.md`

## What to build

Every request after a switch carries the active user's token, so the server enforces that user's content-rating limit and watch state. This covers timeline reports, HLS fallback, subtitle and image requests. AVPlay cannot send headers, so the token also goes in the query string. The account token is used only to list Home users and to switch. No token appears in the log.

## Acceptance criteria

- [ ] First write failing tests: timeline, HLS, subtitle and image URLs carry the active user's server token; the account token appears only in `listUsers` and `switchUser`; the log output holds no token.
- [ ] Extend `test/server.test.mjs` with a request that carries the user token.
- [ ] `tsc` reports zero errors. `./scripts/dev.sh ./scripts/check.sh` passes.
