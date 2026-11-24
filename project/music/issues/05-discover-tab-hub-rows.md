# 05: Discover tab: server hub rows

Status: ready-for-agent
Blocked by: 04

## What to build

The Music tab opens on Discover. Discover shows the rows the server sends for the Music library, in the server order. The tab order is Discover, Albums, Artists (Playlists comes with ticket 14). Discover shows no station or mix hub (the Stations row is ticket 15). Enter on an album or artist tile opens nothing yet.

- Rows come from `GET /hubs/sections/{id}`.
- Hubs whose context holds a station or a mix are dropped. The probe (ticket 01) gives the exact contexts.
- Rows use the album and artist tiles from ticket 04.

Spec: `project/music/spec.md` (Discover, decisions Q14, Q19).

## Acceptance criteria

- [ ] Tests are written and seen failing first, with the hub fixture from ticket 01: row order equals server order; station and mix hubs are absent.
- [ ] Discover is the first tab and is the tab the Music tab opens on.
- [ ] A row with no items does not show.
- [ ] The `music` ui-check scenario checks: Discover rows in order, no station hub.
- [ ] Every new web API and CSS feature works in Chromium 56.
- [ ] `tsc -p jsconfig.json` has zero errors; `./scripts/dev.sh ./scripts/check.sh` passes.
