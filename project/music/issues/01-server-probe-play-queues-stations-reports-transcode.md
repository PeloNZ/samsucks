# 01: Server probe: play queues, stations, reports, transcode

Status: resolved
Blocked by: None (can start immediately)

## What to build

Call the user's Plex server (no Plex Pass) and record how it answers every music call the spec depends on. Use the `plex-api` skill. The probe writes to the server: it creates play queues and may count plays. Use read-only calls where the answer does not need a write. Save each response as a fixture under `test/fixtures/music/`, so later tickets test against real shapes and not guesses.

Questions to answer:

- `POST /playQueues` (`type=audio`) for an album, an artist, a track with `key`, a playlist (`playlistID`), a station and a shuffled album. Record the response and the window size.
- `GET /playQueues/{id}?window=50`: what the window holds, and what the server returns near the end of a queue.
- `PUT /playQueues/{id}/shuffle`, `/unshuffle` and `/reset`: do they work, and do they work for a queue of a whole artist?
- `GET /hubs/sections/{id}` with and without `includeStations=1`: which hubs return. How to tell a radio station from a Mix Builder in the `hub.music.stations` items.
- A station queue on a server with no Plex Pass: does it fill, and does it refill near the end?
- Does `/:/timeline` count a play for a track when `playQueueItemID` is set, and when it is not? Is the call GET or POST?
- What `/:/scrobble` and `/:/rate` return.
- Which transcode path the server accepts: `/audio/:/transcode/universal/start` or `/music/:/transcode/universal/start`. Record the client profile it needs and the error without one (`/decision`, `X-Plex-Platform=Samsung`).
- How long a stored play queue stays valid, and what `GET /playQueues/{id}` returns after the queue is gone.

Write the answers to `project/music/probe.md` as one table: question, call, result, fixture name. Update `spec.md` "Not verified" so it lists only what the probe left open.

## Acceptance criteria

- [x] Every question above has an answer in `project/music/probe.md`, or a one-line reason it could not be answered.
- [x] A fixture exists in `test/fixtures/music/` for each play-queue, hub, timeline, scrobble, rate and transcode response.
- [x] Fixtures hold no token, no server URL and no user name.
- [x] The probe lists each write it made (queues created, plays counted) so the user can undo them.
- [x] `spec.md` "Not verified" is updated.
- [x] `./scripts/dev.sh ./scripts/check.sh` passes.

## Answer

`project/music/probe.md` answers every question in one table, and `test/fixtures/music/` holds a scrubbed real response for each play-queue, hub, timeline, scrobble, rate and transcode call. The server was the user's own (PMS 1.43.5, no Plex Pass), reached through the Plex relay. The probe wrote to it; the list of writes and what was restored is in `probe.md`.

Findings that change later tickets:

- Transcode: use `/audio/:/transcode/universal/...` (`/music/...` also works). Call `/decision` for the session first, or `start.m3u8` answers 400. Without a client profile the decision refuses (general code 2000, transcode code 4005, "No conversion profile found for protocol hls"). The profile goes in `X-Plex-Client-Profile-Extra` as a query parameter: `add-transcode-target(type=musicProfile&context=streaming&protocol=hls&container=mpegts&audioCodec=aac,mp3)`. A flac track came back as aac 258 kbit/s. `protocol=http` with an mp3 target gives an mp3 stream.
- Stations: `GET /hubs/sections/{id}` returns the `hub.music.stations` hub only with `includeStations=1`. Its items are playlists with `radio: "1"` and a key `/library/sections/{id}/stations/{n}`. Play one with `POST /playQueues` and `uri=server://{machine}/com.plexapp.plugins.library{key}`. An artist's radio comes from `GET /library/metadata/{artist}?includeStations=1` (the `Stations` tag). A Mix Builder cannot be told apart: this server has none.
- Stations work on a server with no Plex Pass: all four library stations and an artist radio filled, and a station queue refills as the selected item nears its end (the server keeps about 200 items ahead; the refill happens on `GET /playQueues/{id}`). `playQueueTotalCount` of a station is not the item count. A station queue has `allowShuffle: false`.
- Timeline: `POST /:/timeline` (GET also works) counts a play on its own once the time is past the threshold (counted at 91 %), with or without `playQueueItemID`. `PUT /:/scrobble` after that counts a second play. Ticket 16 should not send both. Both `scrobble` and `rate` answer 200 with an empty body (`text/html`); `rating=-1` clears a rating.
- Timeline also moves the queue's selected item (by `playQueueItemID`, or by `ratingKey` when it is left out). A `playing` timeline opens a server session; send `stopped` to close it.
- Queue life: the server removes the older queue when the same client ID makes a new one, so the app holds one queue. The newest queue was still there after 26 minutes (21 idle). `GET` for a queue that is gone is an HTTP 404 with an HTML body.
- Window: `window=N` counts items on each side of the center, so `window=50` returns up to 101 items. The default is 10 (21 items). `POST` ignores `window`. Near the end of a queue the window shrinks; it does not wrap.
- Shuffle and reset: `shuffle`, `unshuffle` and `reset` work for an artist queue. A shuffled artist queue holds fewer items (117 against 130) because the server drops duplicate tracks. `reset` answers with an empty window and the old selected item; a `GET` after it shows the first item selected, in the shuffled order if the queue is shuffled. The spec's repeat-all plan (reset, then play the first item) works if the app reads the queue again after the reset.
- A `POST /playQueues` for an artist holds 130 tracks but returns 21. The app must read the rest with `GET` and `center`.

Spec text that the probe contradicts (`spec.md` is not changed, apart from "Not verified"): "Reports to the server" says the app sends `PUT /:/scrobble` when a track ends; a timeline at the end already counts the play. "The TV reads a window from `GET /playQueues/{id}?window=50`" returns up to 101 items, not 50. "Reset" returns no items.

Fixtures: the real captures have new names. The invented fixtures from tickets 04 and 05 stay because the Music screen tests and `tools/ui-check.mjs` assert on their names. They lost `leafCount` and `childCount` (the server sends neither in a section list), and the station hub in `section-hubs.json` has the real shape. Details are in `probe.md`.

Verified: `./scripts/dev.sh ./scripts/check.sh` passes.

Deviations: no TDD (a spike). The branch is `dev-music-01-probe-run`: `dev-music-01-probe` already exists in another worktree at an older commit. One `start.mp3` call read about 6 MB of audio before curl stopped it. A second client ID was not used, so whether another client removes the queue is open.

Follow-ups:
- `app/js/features/music.js` `subtitle` for artists reads `childCount`, which the server does not send in a section list: the artist tile subtitle is empty on a real server. Ticket 04 code; get the album count another way or drop the subtitle.
- `test/music-screen.test.mjs` and `tools/ui-check.mjs` still assert on invented hub titles ("Recently Added") that a real server does not send ("Recently Added in Music").
- The album and artist `lastViewedAt` of the probe's test tracks show the probe's time and cannot be restored by an API call (see `probe.md`).
