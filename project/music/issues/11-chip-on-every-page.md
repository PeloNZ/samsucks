# 11: Chip on every page

Status: resolved
Blocked by: 08

## What to build

A chip at the top right of every page shows what plays. Enter on it opens now-playing. The user leaves now-playing with Back, browses on, and always sees and reaches the chip.

- The chip shows on the main Home, the Music tab, and the album, artist and playlist pages (and any parent page of now-playing).
- It shows "♪ title · artist", or ❚❚ when paused. It hides when nothing plays and no queue is stored.
- It takes focus on every page. Enter opens now-playing.
- The chip is one component in one place, not one copy per screen.
- The chip text is at least 28 px and stays inside a 5% margin.

Spec: `project/music/spec.md` (Chip, decisions Q8). Prototype screenshots: `project/music/img/prototype-a-chip.png`, `prototype-a-artist-chip.png`, `prototype-a-main-home-chip.png`.

## Acceptance criteria

- [x] Tests are written and seen failing first for the chip state: playing, paused, nothing playing.
- [x] The chip shows on the main Home and on the Music tab.
- [x] The chip takes focus on each page and Enter opens now-playing.
- [x] Back from now-playing returns to the page it came from.
- [x] The chip hides when nothing plays.
- [x] The `music` ui-check scenario checks: Back with the chip, chip on Home, chip opens now-playing.
- [x] Only `transform` and `opacity` animate.
- [x] Every new web API and CSS feature works in Chromium 56.
- [x] `tsc -p jsconfig.json` has zero errors; `./scripts/dev.sh ./scripts/check.sh` passes.

## Answer

One chip element (`app/js/ui/chip.js`, `createChip`) sits over every screen at the top right, inside the 5 % margin: 54 px from the top, 96 px from the right, 28 px text, at most 480 px wide with an ellipsis. It reads "♪ title · artist", or "❚❚ title · artist" while paused (`chipText`, a pure function).

- It shows on the screens named home, music, album, artist and playlist while a track plays or is paused. It hides on now-playing, the video player, the Movies/TV library, detail, Settings, Search, users and login. Search joins the list in ticket 19, when it becomes a parent of now-playing.
- Focus: a screen leaves Up unhandled at its top zone (Home's top bar, the Music tab bar, the album and playlist buttons, the artist page's Play all). The router's global handler in `app.js` then gives focus to the chip. While it has focus, the chip takes keys before the screen, after the music keys: Enter opens now-playing (`nav.openMusic`), Down or Back give focus back to the page, Up, Left and Right stay. A screen change or a stop takes focus off it.
- While the chip has focus, `html.chip-focus` dims the page's own focus mark (opacity only). While it shows, `html.chip-shown` ends the Home top bar left of the chip; the nav is a sliding strip, so every item stays reachable.
- `router.onTopChange(fn)` is new. It tells listeners about each new top screen before its `onShow`, so Home measures its nav after the chip state has changed.

Tests: `test/chip.test.mjs` (text, shown and hidden pages, focus keys, `chip-shown`), `test/router.test.mjs` (listeners and their order), and one Up test each in the Home, Music, album and artist screen tests. One Music test changed: the tab bar now passes Up on. ui-check `music`: Back with the chip, the chip on Home, Up focuses it, Enter opens now-playing, Back returns to Home. check.sh, tsc and ui-check `library` pass.

Chrome check (2026-11-29, the user's server): the chip shows on the album page, the Music tab and Home; Up focuses it and dims Play; Enter opens now-playing and Back returns to the album. On Home the chip first covered the Search and Settings icons; `chip-shown` fixed that.

The chip covers less than the plan said ("every screen music plays under"). The Movies/TV library, detail and Settings never open now-playing, and the library header sits where the chip would go.

Review fixes: the dim rule touched hidden rings; the router told listeners after `onShow`; the label lagged the text while focused.
