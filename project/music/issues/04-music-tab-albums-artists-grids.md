# 04: Music tab with Albums and Artists grids

Status: ready-for-agent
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
