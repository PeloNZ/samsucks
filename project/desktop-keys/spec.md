# Desktop keys for remote-only actions

Status: ready-for-agent

## Problem Statement

The developer runs the app in a desktop browser (`./scripts/web.sh`) to work on the UI without the TV. The keyboard sends only the arrow keys, Enter, Back (Backspace, Esc), play/pause (Space) and page up/down. No key sends play, pause, stop, fast-forward, rewind, the four colour keys or info. The developer cannot test the player controls, the Library yellow-key action or the info panel without deploying to the TV.

## Solution

Fixed keyboard keys send each remote-only action in the desktop browser:

| Key | Action |
|---|---|
| P | play |
| U | pause |
| S | stop |
| F | fast-forward |
| R | rewind |
| 1 | red |
| 2 | green |
| 3 | yellow |
| 4 | blue |
| I | info |

Space stays play/pause. A key pressed with Cmd or Ctrl goes to the browser, so shortcuts such as Cmd+R still work. In the Search text field, these keys type text. The README lists every desktop key.

## User Stories

1. As the developer, I want P to send play, so that I can start playback from Home, Library, Search, Detail and the player in the browser.
2. As the developer, I want U to send pause, so that I can test the player's pause path apart from play/pause.
3. As the developer, I want S to send stop, so that I can test how the player stops and closes.
4. As the developer, I want F to send fast-forward, so that I can test seeking forward in the player.
5. As the developer, I want R to send rewind, so that I can test seeking back in the player.
6. As the developer, I want 1 to send red, so that I can test any screen action on the red key.
7. As the developer, I want 2 to send green, so that I can test any screen action on the green key.
8. As the developer, I want 3 to send yellow, so that I can test the Library yellow-key action.
9. As the developer, I want 4 to send blue, so that I can test any screen action on the blue key.
10. As the developer, I want I to send info, so that I can open the info panel in the player and on Detail.
11. As the developer, I want Space to keep sending play/pause, so that the existing desktop key still works.
12. As the developer, I want Cmd+R and Ctrl+R to reload the page, so that the rewind key does not block reload.
13. As the developer, I want any key pressed with Cmd or Ctrl to reach the browser, so that browser shortcuts (Cmd+F, Cmd+1, Ctrl+S) keep working.
14. As the developer, I want letters and digits to type into the Search field when it has focus, so that I can search for titles with P, S, F, R, I or 1–4 in them.
15. As the developer, I want Back, up, down and Enter to keep leaving or submitting the Search field, so that Search navigation does not change.
16. As the developer, I want held F or R to repeat through the same input path as a remote key, so that seeking in the browser acts as it does on the TV.
17. As the developer, I want the dev remote and the TV remote to keep sending the same actions, so that the new keys change nothing on the TV.
18. As the developer, I want a key table in the README, so that I do not read source to find the keys.
19. As a contributor, I want the key table to list the old keys as well, so that one place shows every desktop key.

## Implementation Decisions

- The key-to-action map in the platform module (`platform/tizen.js`) gets the ten new keyCodes. It maps keyCode only, the same as the existing entries.
- The map's lookup function returns no action when the event has Cmd (`metaKey`) or Ctrl (`ctrlKey`) held. This applies to every key, old and new, so browser shortcuts always reach the browser.
- `input.js` does not change. Its keydown handler already lets a focused text input keep every action except back, up, down and enter, so the new letters and digits type into Search.
- The new actions use the existing action names (`play`, `pause`, `stop`, `ff`, `rw`, `red`, `green`, `yellow`, `blue`, `info`), which screens already handle. No screen changes.
- Non-navigation actions go to the handler at once, not once per frame. This is existing `input.js` behaviour and stays.
- The README desktop-browser section gets a table of all desktop keys.

## Testing Decisions

- One seam: the `input.js` keydown listener. A test fires a fake keydown event at the listener and asserts which action the function set by `setHandler` receives (or that it receives none). This proves the key map, the Cmd/Ctrl skip and the Search-field pass-through through the public input path.
- The test's fake `document` keeps the listener that `input.js` registers for `keydown`, and lets the test set `activeElement`. No other fakes. The fake event carries `keyCode`, `metaKey`, `ctrlKey`, `repeat` and a `preventDefault` stub.
- Expected values come from the key table in this spec, not from the map in source.
- Tests to write, one at a time, each failing first:
  - Each new key sends its action (one assertion per row of the table).
  - Cmd+R and Ctrl+R send no action and do not call `preventDefault`.
  - With an `INPUT` focused, S sends no action and does not call `preventDefault`; Back still sends `back`.
  - Space still sends `playpause`.
- Prior art: `test/input.test.mjs` fakes `document` and `requestAnimationFrame` and imports `input.js`; extend it.
- Do not test that a screen reacts to the action; screens already handle these actions and that is outside this change.

## Out of Scope

- Remappable keys or a settings screen for keys.
- An on-screen key help overlay.
- Browser media keys (keyCodes 176–179); macOS usually takes them first.
- Changes to TV remote handling, `registerKeys`, or the dev remote.
- New screen behaviour for any colour key.

## Further Notes

- The Tizen TV remote never sends keyCodes for letters or digits outside a text input, so the new entries do not change behaviour on the TV.
- The TV's on-screen keyboard types into the Search field, which `input.js` already exempts.
