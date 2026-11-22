# 01: Desktop keys send remote-only actions

Status: resolved
Blocked by: None (can start immediately)

## What to build

In the desktop browser, fixed keys send each remote-only action: P play, U pause, S stop, F fast-forward, R rewind, 1 red, 2 green, 3 yellow, 4 blue, I info. Space stays play/pause. A key pressed with Cmd or Ctrl goes to the browser, so Cmd+R still reloads. In the Search text field, the new keys type text; Back, up, down and Enter still leave or submit the field. The README desktop-browser section lists every desktop key, old and new. Nothing changes on the TV or the dev remote.

Spec: `project/desktop-keys/spec.md`.

## Acceptance criteria

- [x] Each of the ten keys sends its action. One test per row of the spec key table, each written and seen failing first.
- [x] Cmd+R and Ctrl+R send no action and do not call `preventDefault`.
- [x] With an INPUT focused, S sends no action and does not call `preventDefault`; Back still sends `back`.
- [x] Space still sends `playpause`.
- [x] Tests fire a fake keydown at the listener that `input.js` registers and read the action through `setHandler`. The fake `document` keeps the `keydown` listener and lets the test set `activeElement`. Expected values come from the spec table, not from the source map.
- [x] `input.js`, screens, `registerKeys` and the dev remote stay unchanged.
- [x] The README table lists old and new desktop keys, the Cmd/Ctrl rule and the Search-field rule.
- [x] Manual check in `./scripts/web.sh`: I opens the info panel on Detail, 3 runs the Library yellow action, Cmd+R reloads the page.
- [x] `./scripts/dev.sh ./scripts/check.sh` passes.

## Open question

The spec says the TV remote sends no digit keyCodes outside a text input. Pressing 1 on the TV showed nothing, but red has no action on Home. Pressing 3 on Library on the TV is not tested.
