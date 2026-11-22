# 07: Switch user from Settings

Status: ready-for-agent
Blocked by: 02, 03
Parent: `project/users-ratings/spec.md`
Design: prototype board "Settings 2" at https://claude.ai/artifact/HPM3zTSTHXA4Riz1Aq7k8n

## What to build

Settings shows the active user in a chip at the top right: avatar disc, name, and "Watching now" (with "Restricted" for a managed user). The chip is not focusable. "Switch user" is the first row. Enter opens the user screen. Back on the user list returns to Settings. After a switch, the screen resets the stack to Home, so Back never reaches the previous user's screens. The app asks for the User PIN on every switch. The existing "Signed in as · Sign out" row stays, and sign-out also removes the account token.

## Approved screenshot

Rendered at 1920×1080 with the app's fonts. Keep it for the user README. Replace it with a TV capture when the screen ships.

![Settings with active user chip and Switch user row](../screenshots/06-settings-switch-user.png)

## Acceptance criteria

- [ ] First write failing tests: from Settings, Back on the list returns to Settings; `done` from Settings resets the stack to Home; Back from that Home does not show the previous user's screens.
- [ ] The Settings screen matches the prototype board.
- [ ] A protected user asks for the User PIN on every switch.
- [ ] `tsc` reports zero errors. `./scripts/dev.sh ./scripts/check.sh` passes.
