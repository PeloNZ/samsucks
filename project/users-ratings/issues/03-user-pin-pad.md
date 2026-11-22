# 03: User PIN pad

Status: ready-for-human
Blocked by: 02
Parent: `project/users-ratings/spec.md`
Design: prototype board "PIN pad 1" at https://claude.ai/artifact/HPM3zTSTHXA4Riz1Aq7k8n

## What to build

Enter on a protected user opens the PIN pad. The avatar and name show on the left. On the right: four dots, a message line, and a 3×4 grid with the digits 1 to 9, an empty cell, 0 and a delete key. Arrows move focus and skip the empty cell. Enter presses the key. The fourth digit submits once, with no confirm key.

A wrong PIN clears the dots and shows "Wrong PIN. Try again." in coral. The viewer can retry. Back returns to the user list. Map the lockout and the response code to statuses from ticket 01's answer.

## Approved screenshots

Rendered at 1920×1080 with the app's fonts. Keep them for the user README. Replace them with TV captures when the screen ships.

![PIN pad, empty](../screenshots/03-pin-pad.png)
![PIN pad, two digits entered](../screenshots/04-pin-pad-entering.png)
![PIN pad, wrong PIN](../screenshots/05-pin-pad-wrong.png)

## Design rules (from the prototype)

- Focused key: cream fill, dark text, as the app's buttons. Unfocused: 12% cream fill.
- Dots: empty ring, filled when entered. Never show the digits.
- Focus starts on key 1 each time the pad opens.
- Digit keys 0-9 (remote number keys, keyboard top row and numpad) enter that digit on the open pad, whatever key has focus.

## Acceptance criteria

- [x] First write failing tests, one at a time, at the connection seam: a protected user without a PIN gives `pin-needed` and sends no switch request; the right PIN reaches `done` and the request carried the PIN; a wrong PIN gives `wrong-pin`, writes nothing to the session or store, and a retry with the right PIN reaches `done`.
- [x] Screen tests through `onKey`: Enter on a protected user opens the pad; four digits submit once; delete removes one digit; `wrong-pin` clears the dots and shows the message; Back on the pad returns to the list.
- [x] The pad is a component of the user screen. It reuses pooled DOM and creates no nodes on focus moves.
- [x] The lockout status from ticket 01 shows a clear message.
- [ ] The pad matches the prototype board.
- [x] `tsc` reports zero errors. `./scripts/dev.sh ./scripts/check.sh` passes.
- [x] Moves checked on the NU7090 feel instant.

## Open question

- Moves checked on the NU7090: done by the owner on 2026-11-22. Pad focus moves feel instant.
- The pad matches the prototype board: unticked. `node tools/ui-check.mjs pin` screenshots (`build/ui-check/pin/`) were compared with the approved PNGs. Visible differences: background about 3 levels darker (WebGL ambience); digit glyphs about 1px left of the PNG; backspace icon drawn with a slightly different outline. Compare with the prototype board by eye.
- PIN lockout: unmeasured (ticket 01). The lockout box maps to the 429 message only ("plex.tv is busy. Wait a moment."), shown on the pad, never `wrong-pin`, never a sign-out. Measure the lockout on the v1 route and add a status if it differs.
- Any 401 on a switch that sent a PIN shows "Wrong PIN". An expired account token also gives 401, so the viewer would see "Wrong PIN" until ticket 08 handles a 401 on the account token.
- Remote digit keys: `registerKeys()` registers the TV number keys and the pad takes `digit0` to `digit9`. Checked in unit tests and in Chromium (`node tools/ui-check.mjs pin`); not checked on the TV.
- After a failed switch the viewer types the PIN again; there is no "Press OK to retry" on the pad.
- The PIN stays in the pad's memory until the pad opens again.
