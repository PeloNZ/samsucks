# 06: Per-user Home cache

Status: resolved
Blocked by: 02
Parent: `project/users-ratings/spec.md`

## What to build

The Home cache has one entry today, keyed by server id. Key it by Home user id and server id. A user paints Home fast from their own cache after the pick. A switch never paints another user's cache. Sign-out removes the account token and every cache.

## Acceptance criteria

- [x] First write failing tests: a switch changes the cache key; the new user does not read the old user's cache; the same user reads their own cache after a second launch; sign-out clears the account token and every cache.
- [x] A cache written by the previous version is ignored, not shown to any user.
- [x] `tsc` reports zero errors. `./scripts/dev.sh ./scripts/check.sh` passes.
