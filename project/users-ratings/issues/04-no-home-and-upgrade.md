# 04: No-Home accounts keep today's launch, and upgrade cleanup

Status: ready-for-agent
Blocked by: 02
Parent: `project/users-ratings/spec.md`

## What to build

An account with no Plex Home skips the user screen. The device stores a `noHome` flag. With the flag set, boot opens Home from cache and runs `verify`, even with plex.tv down. `verify` also calls `listUsers` in the background. If a Home now exists, it clears the flag and opens the user screen.

For a Home account, `restore()` deletes the old saved `server` and `user` records the first time the user screen shows. A no-Home account keeps them. Existing installs keep the account token, so no one signs in again. Sign-out clears the flag. A skip-login dev build (`lan-dev`) skips all of this.

## Acceptance criteria

- [ ] First write failing tests at the connection seam: a no-Home account sets the flag and restores `session.user` and `session.server` from the store; a Home account restores neither; an old store written by the previous version restores with no migration; the old `server` and `user` records are removed when the user screen first shows for a Home account.
- [ ] Boot test: a no-Home account opens Home from cache with plex.tv down.
- [ ] A Home that appears later clears the flag and opens the user screen.
- [ ] Sign-out clears the flag.
- [ ] The release-over-dev wipe in boot still works.
- [ ] `tsc` reports zero errors. `./scripts/dev.sh ./scripts/check.sh` passes.
