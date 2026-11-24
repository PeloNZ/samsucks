# 12: Resume the last queue after relaunch

Status: ready-for-agent
Blocked by: 11

## What to build

After the user opens the app again, the chip offers to resume the last queue.

- The chip shows the stored queue's current track, paused.
- Enter reads `GET /playQueues/{id}` and resumes playback.
- When the server answers 404, the app clears the stored queue and hides the chip.
- A stored queue for another user or another server is ignored and cleared.
- `signOut()` clears the stored queue.
- How long a server keeps a queue comes from the ticket 01 result.

Spec: `project/music/spec.md` (Chip, decision Q22).

## Acceptance criteria

- [ ] Tests are written and seen failing first with the fake server: resume with a stored queue; resume with a 404; a queue stored for another user or server.
- [ ] After a relaunch with a stored queue, the chip shows the current track, paused.
- [ ] Enter on the chip resumes playback and opens now-playing.
- [ ] A 404 clears the store and hides the chip.
- [ ] Sign-out clears the stored queue.
- [ ] Every new web API works in Chromium 56.
- [ ] `tsc -p jsconfig.json` has zero errors; `./scripts/dev.sh ./scripts/check.sh` passes.
