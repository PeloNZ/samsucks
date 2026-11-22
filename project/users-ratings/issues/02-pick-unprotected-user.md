# 02: Pick an unprotected Home user at launch

Status: ready-for-human
Blocked by: 01
Parent: `project/users-ratings/spec.md`
Design: prototype board "User screen A" at https://claude.ai/artifact/HPM3zTSTHXA4Riz1Aq7k8n

## What to build

A restored Home account opens the user screen. It shows the Home users as centred circles with the first letter of the name (or the Plex avatar when it can load at the exact size), the name below, a lock badge on a protected user and a "Restricted" tag on a managed user. Left and right move focus. Enter on an unprotected user switches to it. The app then shows `switching`, the server statuses, and opens Home as that user.

The active user's plex.tv token and server record stay in memory. Only the account token is stored. A "no Home" answer acts as the account, as today.

Add the glossary terms Account, Home user and User PIN, and edit the Connection sentence about restart. Add the Decisions-so-far line to the roadmap map.

## Approved screenshots

Rendered at 1920×1080 with the app's fonts. Keep them for the user README. Replace them with TV captures when the screen ships.

![Who is watching, Sam focused](../screenshots/01-who-is-watching.png)
![Who is watching, protected user focused](../screenshots/02-who-is-watching-protected-focus.png)

## Design rules (from the prototype)

- Title "Who is watching?" top centre. Four tiles fit in one row.
- Focus: a coral ring on the focused circle and a slight scale. Animate only `transform` and `opacity`. Do not animate `box-shadow`. Create no DOM nodes on focus moves.
- Back does nothing at launch.
- `plex-unreachable` shows "Can't reach plex.tv. Retrying…" and Enter retries.
- `finding-servers` shows "Finding your servers…". Change the shared text in `ui/server-picker.js`; the old text is wrong after a switch.

## Acceptance criteria

- [x] First write failing tests, one at a time, at the connection seam: `listUsers` returns the protected and restricted flags; "no Home" uses the account token; an unprotected user reaches `done`; after `done` every request carries the user token and the account token appears only in `listUsers` and `switchUser`; `cancel()` during a switch writes nothing; `restore()` loads the account token and leaves the active user empty.
- [x] Screen tests through `onKey`: arrows move focus; Enter on an unprotected user starts the switch.
- [x] The adapter has `homeUsers` and `switchUser`. It uses JSON if ticket 01 found the v2 route returns JSON, else it parses the XML.
- [x] The user screen follows the router screen contract and opens through `nav.js`.
- [ ] The screen matches the prototype board.
- [x] `test/imports.test.mjs` passes with the new modules.
- [x] `tsc` reports zero errors. `./scripts/dev.sh ./scripts/check.sh` passes.
- [x] Moves checked on the NU7090 feel instant.

## Open question

- Moves checked on the NU7090: done by the owner on 2026-11-22. Focus moves on the user screen feel instant.
- The screen matches the prototype board: unticked. `node tools/ui-check.mjs users` screenshots (1920x1080, in `build/ui-check/users/`) differ from the approved PNGs only in: background about 3 levels darker than the PNG (the app's WebGL ambience draws `0b0d12` darker); the "Restricted" tag is about 2px narrower; the tag text is slightly dimmer. Compare against the prototype board by eye.
- Fresh sign-in: Login still ends at Home as the account, not at the user screen. The user screen shows from the next launch. Decide if Login `onDone` should open the user screen.
- No-Home answer: ticket 01 did not capture what plex.tv answers for an account with no Plex Home. `listUsers` treats only an empty list as no Home. Any error shows the "Can't reach plex.tv" text.
- "Retrying…" text: no timer retries, to avoid more rate limits. Enter retries.
- The Home cache is now keyed by user id too (security fix); ticket 06 can extend it.
- Until ticket 04 lands, a no-Home account needs plex.tv at launch and Settings shows "Signed in as —".
- Until ticket 08 lands, a 401 on the account token leaves the viewer on the user screen with no way to sign out.
- Protected users show a lock but Enter does nothing until ticket 03.
- Server pick after a switch asks every launch with several servers until ticket 05.
