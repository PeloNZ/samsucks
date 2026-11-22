# 02: Pick an unprotected Home user at launch

Status: ready-for-agent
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

- [ ] First write failing tests, one at a time, at the connection seam: `listUsers` returns the protected and restricted flags; "no Home" uses the account token; an unprotected user reaches `done`; after `done` every request carries the user token and the account token appears only in `listUsers` and `switchUser`; `cancel()` during a switch writes nothing; `restore()` loads the account token and leaves the active user empty.
- [ ] Screen tests through `onKey`: arrows move focus; Enter on an unprotected user starts the switch.
- [ ] The adapter has `homeUsers` and `switchUser`. It uses JSON if ticket 01 found the v2 route returns JSON, else it parses the XML.
- [ ] The user screen follows the router screen contract and opens through `nav.js`.
- [ ] The screen matches the prototype board.
- [ ] `test/imports.test.mjs` passes with the new modules.
- [ ] `tsc` reports zero errors. `./scripts/dev.sh ./scripts/check.sh` passes.
- [ ] Moves checked on the NU7090 feel instant.
