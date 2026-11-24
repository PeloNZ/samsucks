# 15: Stations row

Status: ready-for-agent
Blocked by: 05, 09

## What to build

Discover gets a Stations row as its first row. Enter on a station plays it. A station is a continuous queue, so now-playing hides Shuffle and Repeat for it.

- The row holds the radio stations from the hub with context `hub.music.stations`. It does not hold Mix Builders.
- The request adds `includeStations=1`. This parameter is not in the official spec; the ticket 01 result says whether it is needed.
- Enter on a station calls `POST /playQueues` with the station `uri`.
- The queue refills as the ticket 01 result says.
- Discover shows no other station or mix hub.

Spec: `project/music/spec.md` (Discover, decisions Q19, Q20).

## Acceptance criteria

- [ ] Tests are written and seen failing first with the ticket 01 fixtures: the row holds stations and no Mix Builder; Enter creates a station queue; a station queue refills near its end.
- [ ] The Stations row is the first Discover row.
- [ ] Now-playing hides Shuffle and Repeat for a station.
- [ ] If a station cannot play without Plex Pass, the app shows "Can't play on this device" and does not crash (follows the ticket 01 result).
- [ ] The `music` ui-check scenario checks: Stations row first, a station plays.
- [ ] Every new web API and CSS feature works in Chromium 56.
- [ ] `tsc -p jsconfig.json` has zero errors; `./scripts/dev.sh ./scripts/check.sh` passes.
