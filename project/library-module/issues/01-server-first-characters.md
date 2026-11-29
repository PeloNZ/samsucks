# 01: Named `Server` method for the letter index

Status: resolved
Blocked by: bug 08 (`project/bugs/issues/08-filter-panel-reloads-on-key-order.md`)
Parent: `project/library-module/spec.md` (decision 7)

## What to build

`screens/library.js` `loadLetters` calls `session.server.get('/library/sections/' + section.key + '/firstCharacter', { type })` and reads `mc.Directory` and `d.size`. Every other library call has a named `Server` method. Add one for this route.

- `Server.firstCharacters(sectionKey, type)` returns `[{ title, size }]`. An answer with no `Directory` returns `[]`.
- `loadLetters` calls it and builds `start` offsets from `size`. It reads no Plex field name.

## Acceptance criteria

- [x] A failing test first in `test/server.test.mjs`: the method asks `/library/sections/<key>/firstCharacter` with the `type` parameter and returns `[{ title, size }]`; an answer with no `Directory` returns `[]`. Take the response shape from `test/fixtures/library-filters/` (add a `firstCharacter` fixture there if none exists; shape from the Plex docs, as in library-filters ticket 01).
- [x] `test/library.test.mjs` fake server offers `firstCharacters` in place of the raw `get` letter answer. All letter tests stay and pass.
- [x] No caller outside `plex/server.js` reads `Directory` for this route.
- [x] `tsc -p jsconfig.json` reports zero errors.
- [x] `./scripts/dev.sh ./scripts/check.sh` passes.

## Answer

`Server.firstCharacters(sectionKey, type)` asks `GET /library/sections/{key}/firstCharacter?type=` and returns `[{ title, size }]`; an answer with no `Directory` gives `[]`. `screens/library.js` `loadLetters` calls it and builds the `start` offsets from `size`; it reads no Plex field name. No caller outside `plex/server.js` reads `Directory` for this route.

Tests: two in `test/server.test.mjs` (the request with `type` and the answer from `test/fixtures/library-filters/first-characters.json`; no `Directory`). The `test/library.test.mjs` fake server offers `firstCharacters` in place of the raw `get`; every letter test stays and passes. check.sh and tsc pass.
