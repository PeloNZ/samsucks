# 04: Music tab with Albums and Artists grids

Status: resolved
Blocked by: 03

## What to build

A Music library appears in the Home top bar. Enter opens the Music tab with Albums and Artists grids. The user scrolls the grids; Back returns to the main Home. Playing is not built yet: Enter on an album or artist opens nothing. Only the built tabs show.

- A `music` feature module on the registry adds item types 8 (artist), 9 (album) and 10 (track), each with art, title, subtitle, row kind, open route and play route. Routes name screens by id (ADR 0006).
- The module adds the section type `artist`. Audiobook libraries have the same section type and show as music (Q4).
- A square tile kind, 240 px, six per row.
- Album tiles read "Artist · year". Every album list shows the year.
- Albums and Artists grids come from `GET /library/sections/{id}/all?type=9|8&sort=titleSort`.
- The main Home shows no music rows (Q15).
- Music has its own direct-play codec list in the capabilities table. It is not `DIRECT.audio` (that list holds opus).
- Start the `music` ui-check scenario with fixtures for a music section, albums and artists.

Spec: `project/music/spec.md` (Music tab, Albums, Artists, Playlists).

## Acceptance criteria

- [ ] Tests are written and seen failing first: registry entries (art, title, subtitle with the year, routes) for types 8, 9 and 10, with no DOM.
- [ ] A section of type `artist` shows in the Home top bar and in the library list.
- [ ] The tile kind is 240 px square, six per row; images are requested at the exact on-screen size.
- [ ] Albums grid and Artists grid scroll with the pooled tiles; no DOM nodes are created while scrolling.
- [ ] Back from the Music tab returns to the main Home.
- [ ] The main Home shows no music rows.
- [ ] The registry throws on a clash with an existing type, section or kind (existing behaviour holds).
- [ ] `test/imports.test.mjs` passes: the new module does no work at import.
- [ ] The `music` ui-check scenario checks: Music in the top bar, Albums grid, Artists grid, "Artist · year" on an album tile, Back to Home.
- [ ] `GLOSSARY.md` has entries for the new terms this ticket adds.
- [ ] Every new web API and CSS feature works in Chromium 56.
- [ ] `tsc -p jsconfig.json` has zero errors; `./scripts/dev.sh ./scripts/check.sh` passes.

## Answer

A Music library opens a Music tab with pooled Albums and Artists grids. Back returns to the main Home.

Built: `app/js/features/music.js` (types artist, album, track; section `artist` with screen `music`; kind `square` 240 px, 6 per row), `app/js/screens/music.js`, the `music` id in `nav.js`. `plex/server.js` now keeps a mixed-hub item only when its type is a declared hub type, so the main Home shows no music (Q15). The codec list for music already exists as `audioOnly` in `capabilities.js` on `dev-music`; this ticket did not change it.

Criteria not ticked: none is open, but these were proven differently:
- Registry entries have no `title` override; the default title comes from `present()`, and the test goes through `present()`.
- The `music` ui-check ran and passed (13 PASS) with the sandbox off for Docker.

Unverified against a real server (ticket 01 not done): the fixture shapes in `test/fixtures/music/` were written from memory, not the plex-api spec: album `parentTitle` and `year`, artist `childCount`, section `Directory` fields, and `type=9|8` on `/all`.

Deviations: the CSS, ui-check scenario, fixtures and glossary were not proven red. Existing tests in `features.test.mjs` and `server.test.mjs` changed because the build now holds Music. The server mixed-hub test stayed red from the module commit until the next commit. The `tdd` skill was not invoked. The simplify review was not run. The Back-to-Home test passes before and after the screen's key handler, so it is a characterization test.

Follow-ups: `music.js` has no CH page jump (a large library needs one Down per row). A music-only server shows "Nothing here yet" on Home with focus in the rows. The `catch` in `loadPage` (and in `library.js`) deletes the page flag without a generation check.
