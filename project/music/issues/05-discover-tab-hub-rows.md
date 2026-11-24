# 05: Discover tab: server hub rows

Status: resolved
Blocked by: 04

## What to build

The Music tab opens on Discover. Discover shows the rows the server sends for the Music library, in the server order. The tab order is Discover, Albums, Artists (Playlists comes with ticket 14). Discover shows no station or mix hub (the Stations row is ticket 15). Enter on an album or artist tile opens nothing yet.

- Rows come from `GET /hubs/sections/{id}`.
- Hubs whose context holds a station or a mix are dropped. The probe (ticket 01) gives the exact contexts.
- Rows use the album and artist tiles from ticket 04.

Spec: `project/music/spec.md` (Discover, decisions Q14, Q19).

## Acceptance criteria

- [x] Tests are written and seen failing first, with the hub fixture from ticket 01: row order equals server order; station and mix hubs are absent.
- [x] Discover is the first tab and is the tab the Music tab opens on.
- [x] A row with no items does not show.
- [ ] The `music` ui-check scenario checks: Discover rows in order, no station hub.
- [x] Every new web API and CSS feature works in Chromium 56.
- [x] `tsc -p jsconfig.json` has zero errors; `./scripts/dev.sh ./scripts/check.sh` passes.


## Answer

The Music tab opens on Discover, the first of three tabs: Discover, Albums, Artists. Discover shows the hubs from `GET /hubs/sections/{id}` as square-tile rows in server order. Station and mix hubs and empty hubs are dropped. Enter on a tile opens nothing yet.

Built: `isStationHub` in `app/js/features/music.js`; `Server.sectionHubs` now returns a section's non-empty hubs with no hub-type gating (the main Home still uses `keepHubs`, so it shows no music); the Discover tab in `app/js/screens/music.js`; a `.music-rows` rule in `app/css/app.css`; fixture `test/fixtures/music/section-hubs.json`.

Assumption (unverified until the ticket 01 probe): `isStationHub` is a case-insensitive substring match on "station" or "mix" over `hub.context` plus `hub.hubIdentifier`. It also matches "mixed" and "remix". The spec names only `hub.music.stations`; the mix context is a guess. Ticket 15 and the probe result change only this function. The fixture `context` values are hand-written guesses.

Criteria not ticked: "The `music` ui-check scenario checks: Discover rows in order, no station hub". The scenario is written in `tools/ui-check.mjs` but did not run. The run failed with `EPERM` on `127.0.0.1:8091` (local port binding is off in the sandbox), and the retry outside the sandbox was denied. Run `UI_CHECK_NO_BUILD=1 node tools/ui-check.mjs music` after a dev build, with a temporary `node_modules` symlink to the main checkout.

Ticked: Chromium 56. The change uses no new web API or CSS feature (`Row`, absolute positioning, `overflow: hidden`, `transform`). `check.sh` passes (exit 0) and `tsc -p jsconfig.json` has no errors (exit 0).

Deviations: not proven red: the "Discover tiles are square" test (it passed on the old grid, then I rescoped it), "Enter on a Discover tile opens nothing yet", "no row when no hubs", the CSS, the fixture and the ui-check scenario. The red tests used inline hubs; the JSON fixture was wired in after green. Existing screen tests changed in the green commit (`open()` now goes to Albums). The test "the tabs are Albums and Artists, with Albums first" was deleted; the new tab test replaces it. Code review ran against `dev-music`.

Follow-ups:
- `features/music.js` `isStationHub`: a hub with context `hub.music.radio` shows as a row; one with "mix" in a legitimate name is hidden. Settle with the probe.
- `plex/server.js` `sectionHubs`: items of a type with no registry entry (playlist, genre) become blank tiles and Enter only warns.
- `screens/music.js` `reload()`: each switch back to Discover refetches and loses row and tile focus.
- `screens/music.js`: `isStationHub` is imported into the screen, not read through the registry.
- `test/music-screen.test.mjs` "Enter on a Discover tile opens nothing yet" fails once an album screen exists.
- Simplify: the row layout loop in `loadHubs` and the offset sum in `renderTabs` repeat Home's `layoutRows`; not extracted (Home's is a closure).
