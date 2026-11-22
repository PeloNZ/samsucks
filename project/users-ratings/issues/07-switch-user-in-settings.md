# 07: Switch user from Settings

Status: ready-for-human
Blocked by: 02, 03
Parent: `project/users-ratings/spec.md`
Design: prototype board "Settings 2" at https://claude.ai/artifact/HPM3zTSTHXA4Riz1Aq7k8n

## What to build

Settings shows the active user in a chip at the top right: avatar disc, name, and "Watching now" (with "Restricted" for a managed user). The chip is not focusable. "Switch user" is the first row. Enter opens the user screen. Back on the user list returns to Settings. After a switch, the screen resets the stack to Home, so Back never reaches the previous user's screens. The app asks for the User PIN on every switch. The existing "Signed in as · Sign out" row stays, and sign-out also removes the account token.

## Approved screenshot

Rendered at 1920×1080 with the app's fonts. Keep it for the user README. Replace it with a TV capture when the screen ships.

![Settings with active user chip and Switch user row](../screenshots/06-settings-switch-user.png)

## Acceptance criteria

- [x] First write failing tests: from Settings, Back on the list returns to Settings; `done` from Settings resets the stack to Home; Back from that Home does not show the previous user's screens.
- [ ] The Settings screen matches the prototype board.
- [x] A protected user asks for the User PIN on every switch.
- [x] `tsc` reports zero errors. `./scripts/dev.sh ./scripts/check.sh` passes.

## Open question

- Moves checked on the NU7090: done by the owner on 2026-11-22. Settings focus moves and the switch (Settings, user list, Back, Home) feel instant.
- The Settings screen matches the prototype board: unticked. `node tools/ui-check.mjs settings 8907` screenshots (`build/ui-check/settings/`) were compared with `06-settings-switch-user.png`. The chip (position, disc, text, spacing) looks the same by eye at 1920x1080 after one font-size fix; no pixel diff was run. Visible differences:
  - Background: the app's WebGL ambience gradient (blue top, dark red bottom); the PNG is flat `0b0d12`. This is the existing Settings background; the user and pad screens use a flat one.
  - The disc is always green (class `user-c2`). The user list colours a disc by list position, and Settings does not know the position.
  - "Signed in as" shows the active user (Mia). The PNG shows the account (Chris). A Home account stores no account name (`listUsers` clears the saved user), so the row cannot show it.
  - The "·" in "Signed in as" is one space each side; the PNG shows wider gaps. Existing row; the extra spaces collapse in HTML.
  - Fixture data: Server "Home" (PNG "Plex Office"), footer "SamSUCKS 0.1.0 (dev) · http://10.0.0.2:32400" (PNG "0.9.0").
- The avatar disc shows the first letter only. Spec: use the Plex avatar only when it can load at the exact on-screen size; ticket 01 did not check that plex.tv resizes avatars, and the user list shows letters only. Settings does the same. Add the image to both screens if plex.tv is shown to resize.
- A Home user whose Home later vanishes: Switch user now clears the old user id, restriction and PIN flag (useAccount), so Settings stops showing the row.
- No-Home account (`session.userId === null`): the "Switch user" row is hidden, the chip shows the account name and "Watching now" with no "Restricted" tag. Decide if the chip should hide instead.
- Tests for "done resets the stack", "Back from Home does not reach old screens" and "a protected user asks for the PIN on every switch" passed on first run: the router and the pad already behaved so. They guard the behaviour; they were not seen red.
