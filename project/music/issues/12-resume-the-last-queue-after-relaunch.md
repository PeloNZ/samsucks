# 12: Resume the last queue after relaunch

Status: resolved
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

- [x] Tests are written and seen failing first with the fake server: resume with a stored queue; resume with a 404; a queue stored for another user or server.
- [x] After a relaunch with a stored queue, the chip shows the current track, paused.
- [x] Enter on the chip resumes playback and opens now-playing.
- [x] A 404 clears the store and hides the chip.
- [x] Sign-out clears the stored queue.
- [x] Every new web API works in Chromium 56.
- [x] `tsc -p jsconfig.json` has zero errors; `./scripts/dev.sh ./scripts/check.sh` passes.

## Answer

After a relaunch the chip shows the stored queue's track, paused. Enter resumes it and opens now-playing.

- The stored entry (`musicQueue`) also holds the item's `title` and `artist`, so the chip names the track at launch with no request, and the queue's `kind` and source title (`from`), so a resumed queue shows "Playing from" and a station resumes as a station.
- `music.resumable()` returns `{ title, grandparentTitle }` while nothing plays and the entry belongs to this user and server. An entry for another user or server, or an older entry with no title, is cleared. Before a server is known it decides nothing.
- `music.resumeStored()` reads `GET /playQueues/{id}?window=50` with no `center`. Timeline reports move the server's selection (probe row 20), so the selected item is the one that played last. It holds the window and plays that item. A 404 (probe row 28) clears the entry and tells listeners, so the chip hides. Any other error is logged and keeps the entry.
- `nav.openMusic()` (the chip's Enter) opens now-playing at once when music plays. Otherwise it resumes first, and opens now-playing only if the user is still on the screen that asked.
- Sign-out clears the entry. A Home user switch stops music and keeps the entry: picking the same user at the next launch resumes it, and for any other user `resumable()` clears it (`test/connection.test.mjs`). The switch used to clear the entry, so a Home account (which picks a user at every launch) could never resume.
- A resume while a play waits for its queue does nothing: the play the user chose wins. A stop ends that wait.
- A Home user switch calls `music.leave()`: music stops, and the ratings, repeat, shuffle and source of the user who leaves are forgotten. The stored queue stays.
- Known limit: another user's chip clears the entry, as the ticket asks. So after A, then B, then A, user A has nothing to resume.
- How long the server keeps a queue: the probe saw no time limit (row 27). A new queue from the same client ID replaces the old one.

Tests: `test/music-session.test.mjs` (the entry's fields, resumable for this user and server, cleared for another, resume reads and plays, 404 clears), `test/chip.test.mjs` (a stored track shows paused) and `test/nav-music.test.mjs` (resume then now-playing; a 404 stays on the page). check.sh and tsc pass.

Chrome check (2026-11-29, the user's server): after playing from track 2, pausing and reloading, the chip on Home read "❚❚ Nitro (Youth Energy) · The …". Enter opened now-playing on that track with the rest of the album in Up next.

