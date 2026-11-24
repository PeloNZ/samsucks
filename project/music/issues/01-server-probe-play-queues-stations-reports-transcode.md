# 01: Server probe: play queues, stations, reports, transcode

Status: ready-for-agent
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

- [ ] Every question above has an answer in `project/music/probe.md`, or a one-line reason it could not be answered.
- [ ] A fixture exists in `test/fixtures/music/` for each play-queue, hub, timeline, scrobble, rate and transcode response.
- [ ] Fixtures hold no token, no server URL and no user name.
- [ ] The probe lists each write it made (queues created, plays counted) so the user can undo them.
- [ ] `spec.md` "Not verified" is updated.
- [ ] `./scripts/dev.sh ./scripts/check.sh` passes.
