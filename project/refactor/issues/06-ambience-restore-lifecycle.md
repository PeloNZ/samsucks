# Ambience restore in the screen lifecycle

Type: grilling
Status: resolved
Blocked by: none

## Question

Should the router restore ambience when a screen is revealed (deepening candidate 6)? Read `notes/architecture-deepening.md` candidate 6. Seven screens call `ambience.restore()` in `onShow`. Options: the router calls it, or the screen contract gains a field. What changes in `router.js` and `ui/backdrop.js`? Which screens must not restore (player)? Which test proves it without a DOM? Does this slice touch the scroll path?

Record the spec fields in the answer.


## Answer

Decision: the screen contract gains an `ambience` field, and the router restores it. Accepted by the user in round 1 (Q1 to Q3).

### Spec fields

**Files**
- `router.js`: `reveal()` calls `screen.ambience.restore()` when the field exists, then `screen.onShow()`. The contract comment lists the new field.
- `ui/backdrop.js`: `useAmbience` keeps its interface (`{ set, restore }`). Only its comment changes: the router calls `restore`.
- Seven screens drop `ambience.restore()` and return `ambience` in the screen object: `screens/login.js`, the server picker (in `ui/server-picker.js` after ticket "Sign-in and connection: module interface"), `home.js`, `library.js`, `search.js`, `settings.js`, `detail.js`. An `onShow` that held only that call is removed.
- New: `test/router.test.mjs`.

**JSDoc interface**
```js
/**
 * @typedef {object} Screen
 * @property {HTMLElement} el
 * @property {{ restore(): void }} [ambience]  Restored by the router before onShow.
 * @property {(action: string) => boolean | void} [onKey]
 * @property {() => void} [onShow]
 * @property {() => void} [onHide]
 * @property {() => void} [destroy]
 */
```
- Order in `reveal()`: show element, `ambience.restore()`, `onShow()`. A `set()` inside `onShow` wins.
- `reveal()` already runs for `push`, `replace`, `reset` and `back`, so every case the seven calls cover stays covered.
- The player has no `useAmbience` handle, so it has no field and is never restored. `back()` from the player restores the screen below it, as today.

**Tests** (`test/router.test.mjs`; fake screens `{ el: { classList: fake }, ambience: { restore: spy } }`; no DOM)
- `restore` runs on `push`.
- `restore` runs on `back` for the revealed screen only.
- A screen without the field is not restored and does not throw.
- `restore` runs before `onShow`.
- A hidden screen is not restored.
- Needs the same `window` fakes as `test/input.test.mjs` while `input.js` has import-time listeners (ticket "Boot order: which modules get init()" removes them).

**Perf check**: none. Not on the scroll path: `reveal()` runs once per navigation, and the 2x2 repaint is the same call moved.

**Size**: S.

**Unblocks**: new screens (music, photo, users) cannot forget `restore`.
