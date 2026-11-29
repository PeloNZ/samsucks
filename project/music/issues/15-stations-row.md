# 15: Stations row

Status: resolved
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

- [x] Tests are written and seen failing first with the ticket 01 fixtures: the row holds stations and no Mix Builder; Enter creates a station queue; a station queue refills near its end.
- [x] The Stations row is the first Discover row.
- [x] Now-playing hides Shuffle and Repeat for a station.
- [x] If a station cannot play without Plex Pass, the app shows "Can't play on this device" and does not crash (follows the ticket 01 result).
- [x] The `music` ui-check scenario checks: Stations row first, a station plays.
- [x] Every new web API and CSS feature works in Chromium 56.
- [x] `tsc -p jsconfig.json` has zero errors; `./scripts/dev.sh ./scripts/check.sh` passes.

## Answer

Discover opens with a Stations row. Enter on a station plays it as a continuous queue, and now-playing hides Shuffle and Repeat.

- `Server.sectionHubs(id, { stations: true })` adds `includeStations=1`, which the station hub needs (probe rows 10 and 11; unofficial). The Music screen asks with it.
- The Stations row holds the items of the `hub.music.stations` hub that pass `isStation` (`radio === '1'`, probe row 12), under the hub's own title. Other station and mix hubs stay hidden (`isStationHub`). With no station hub there is no row.
- A station item has the `playlist` type. The music feature's `playlist` entry sends a station's Enter to now-playing with `opts.kind = 'station'`, and a normal playlist still opens its page. `nav.js` takes the queue kind from the route option before `item.type`.
- The session makes the queue with `uri=server://{machine}/com.plexapp.plugins.library{key}` (probe row 5). A station queue is `continuous()`: it never marks the window end, so it reads more items near the end of what it holds; the server adds them on each read (probe row 17). Repeat does not apply to it.
- A queue POST that fails shows "Can't play on this device" (ticket 18) when nothing plays; with music playing, that music plays on unchanged. A new play changes no session state until its queue arrives. The probe found that stations play without Plex Pass (row 16).
- A stored station resumes as a station (continuous, with its name in "Playing from").
- Station tiles show the title only. A station item has no `thumb`, only an icon URI (`playlist://image.radio`).

Tests: `test/server.test.mjs` (`includeStations`), `test/music.test.mjs` (`isStation`, the routes), `test/nav-music.test.mjs` (Enter on a station makes a station queue), `test/music-session.test.mjs` (the station uri, continuous, refill, no repeat, a refused queue), `test/music-screen.test.mjs` (Stations row first, radio stations only, no row without the hub) and `test/now-playing.test.mjs` (hidden buttons, focus skips them). Three Discover tests now use the hubs without the station hub, because they test album rows. ui-check `music`: Stations row first, a station plays. check.sh and tsc pass.

Chrome check (2026-11-29, the user's server, no Plex Pass): Discover showed Library Radio, Deep Cuts Radio, Time Travel Radio and Random Album Radio first. Library Radio played: "Playing from Library Radio", Shuffle and Repeat hidden, Up next from many artists.

Not verified: what a Mix Builder item looks like. The "no Mix Builder" test uses an invented item, a smart playlist without `radio`.
