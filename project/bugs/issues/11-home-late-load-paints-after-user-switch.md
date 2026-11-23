# A slow Home load paints the old user's hub after a user switch

Status: resolved
Category: bug
Source: ticket 09 `destroy` hook check and `/code-review medium` (2026-11-24); read from the code, not reproduced

## Agent brief
**Problem:** `load()` in `app/js/screens/home.js` runs `buildNav(sections)` and `setHubs(hubs)` after its awaits with no check that the screen is still current. `HomeScreen` has no `destroy` hook. When the viewer switches Home user while a load runs, the old answer still reaches `showHero`. `showHero` sets the shared ambience colours from the old user's `UltraBlurColors`, builds image URLs from the new `session.server`, and starts an art timer that nothing clears.

**Required behaviour:**
- A load that finishes after a user or server switch changes nothing on screen and does not touch the ambience.
- Leaving the screen clears `heroTimer` and `artTimer`.
- A load with no switch behaves as today, and still writes its cache entry under its own owner.

**Simplest fix:** `load()` returns before `buildNav` when `session.server !== server`, or when the screen has been destroyed. Add `destroy()` that sets a flag and clears both timers. Keep the owner-keyed cache write from ticket 09.

**Acceptance:**
- A failing test first in `test/home.test.mjs` (the fake server and DOM exist): start a load, switch `session.userId` and `session.server`, let the answer land, assert no hero was set and the ambience is unchanged.
- `tsc -p jsconfig.json` reports zero errors.
- `./scripts/dev.sh ./scripts/check.sh` passes.

## Answer

`load()` in `app/js/screens/home.js` returns at once when the screen is destroyed. After a user or server switch it skips `buildNav` and `setHubs` (so `showHero` and the ambience do not run) and still writes the cache entry under its own owner. `HomeScreen` now has a `destroy()` that sets that flag and clears `heroTimer` and `artTimer`. The cache write runs after the paint, so a destroyed screen (sign-out) does not put a cleared entry back. Tests: four in `test/home.test.mjs` (paints nothing after a switch, paints nothing after destroy, writes no cache after destroy, leaving cancels the hero art).

Not fixed, left as is:
- A load that fails after destroy or a switch still sets the error text on a detached element and logs it.
- Loads can overlap (`onShow` refresh, OK retry, first load); an older answer that lands last overwrites newer rows and cache. This predates the change.
