# 03: User PIN pad

Status: ready-for-agent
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
- Optional: remote digit keys enter digits when the input layer exposes them.

## Acceptance criteria

- [ ] First write failing tests, one at a time, at the connection seam: a protected user without a PIN gives `pin-needed` and sends no switch request; the right PIN reaches `done` and the request carried the PIN; a wrong PIN gives `wrong-pin`, writes nothing to the session or store, and a retry with the right PIN reaches `done`.
- [ ] Screen tests through `onKey`: Enter on a protected user opens the pad; four digits submit once; delete removes one digit; `wrong-pin` clears the dots and shows the message; Back on the pad returns to the list.
- [ ] The pad is a component of the user screen. It reuses pooled DOM and creates no nodes on focus moves.
- [ ] The lockout status from ticket 01 shows a clear message.
- [ ] The pad matches the prototype board.
- [ ] `tsc` reports zero errors. `./scripts/dev.sh ./scripts/check.sh` passes.
- [ ] Moves checked on the NU7090 feel instant.
