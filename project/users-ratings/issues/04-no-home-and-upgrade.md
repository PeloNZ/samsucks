# 04: No-Home accounts keep today's launch, and upgrade cleanup

Status: ready-for-human
Blocked by: 02
Parent: `project/users-ratings/spec.md`

## What to build

An account with no Plex Home skips the user screen. The device stores a `noHome` flag. With the flag set, boot opens Home from cache and runs `verify`, even with plex.tv down. `verify` also calls `listUsers` in the background. If a Home now exists, it clears the flag and opens the user screen.

For a Home account, `restore()` deletes the old saved `server` and `user` records the first time the user screen shows. A no-Home account keeps them. Existing installs keep the account token, so no one signs in again. Sign-out clears the flag. A skip-login dev build (`lan-dev`) skips all of this.

## Acceptance criteria

- [x] First write failing tests at the connection seam: a no-Home account sets the flag and restores `session.user` and `session.server` from the store; a Home account restores neither; an old store written by the previous version restores with no migration; the old `server` and `user` records are removed when the user screen first shows for a Home account.
- [x] Boot test: a no-Home account opens Home from cache with plex.tv down.
- [x] A Home that appears later clears the flag and opens the user screen.
- [x] Sign-out clears the flag.
- [ ] The release-over-dev wipe in boot still works.
- [x] `tsc` reports zero errors. `./scripts/dev.sh ./scripts/check.sh` passes.

## Open question

- The release-over-dev wipe: the code in `app/js/app.js` `start()` is untouched, but no test covers it (`app.js` needs the DOM and the router). Tick this after a check by hand, or add a boot test.

- No-Home answer from plex.tv: ticket 01 did not capture it. `listUsers` treats only an empty `users` list as no Home and stores the `noHome` flag then. Any other answer (an error status, a different body) rejects and changes nothing: the flag and the saved records stay. Capture the real answer from an account with no Plex Home and map it if it is not an empty list.
- Not tried on the TV: the boot paths run only against fakes (`test/launch.test.mjs`, `test/connection.test.mjs`).
- After sign-in, `launch.afterSignIn` calls `listUsers`, then the user screen calls it again: two plex.tv calls in a row for a Home account.
- A failed Home check after sign-in (429 or plex.tv down) opens the user screen, which shows the error and retries on Enter. A no-Home account with plex.tv down at that moment waits there until plex.tv answers.
- A 401 from plex.tv on the account token in the background Home check does nothing (ticket 08 owns it).
- An account that had a Home and later loses it has no stored `user` (`listUsers` deleted it), so `useAccount` leaves `session.user` null and Settings shows "Signed in as —" again.
- An existing no-Home install has no `noHome` flag on the first launch after upgrade. It shows the user screen, then `useAccount` runs `findServers` again: a second server pick with several servers, and an error with plex.tv down. The next launch uses the flag.
- `listUsers` writes the flag and the records after the await without checking that the account token is unchanged. A sign-out during the call can leave `noHome` set.
- `plex/auth.js` `homeUsers` returns `[]` when the body has no `users` key, so an unexpected 200 shape stores `noHome`.
- The background Home check calls `router.reset` whenever it resolves, even if the viewer already opened a screen.
- After sign-in the server is picked and connected before the Home check; a Home account then picks again after choosing a user.
