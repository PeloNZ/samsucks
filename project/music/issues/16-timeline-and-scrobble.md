# 16: Timeline and scrobble

Status: resolved
Blocked by: 06

## What to build

The app reports what plays to the server, so Plex shows the play and counts it.

- `POST /:/timeline` with `ratingKey`, `state`, `time`, `duration` and `playQueueItemID`. The app sends it on each state change and every 10 s.
- `PUT /:/scrobble` (`identifier=com.plexapp.plugins.library`, `key`) when a track has played to its end.
- The request method and the parameters that make the server count a play come from the ticket 01 result.
- A report that fails does not stop playback.
- A stopped player sends a final `stopped` report.

Spec: `project/music/spec.md` (Reports to the server, decision Q3).

## Acceptance criteria

- [x] Tests are written and seen failing first with the fake server and a fake clock: a report on play, pause and stop; a report every 10 s; scrobble at track end and not on a skip.
- [x] Each report holds `playQueueItemID`.
- [x] A failed report does not stop playback.
- [x] Every new web API works in Chromium 56.
- [x] `tsc -p jsconfig.json` has zero errors; `./scripts/dev.sh ./scripts/check.sh` passes.

## Answer

The music session reports to the server with `POST /:/timeline`. Each report holds `ratingKey`, `key`, `identifier`, `playQueueItemID`, `state`, `time` and `duration`. It goes out on play, pause and resume, every 10 s while a track plays (the optional `timers` dep, which `app.js` passes), and as a final `stopped` on stop, skip, jump or a new play. A track that plays to its end sends `stopped` at its full length.

The probe (rows 18 and 21) showed that a timeline at 91 % or more counts the play, and that a scrobble after it counts the play twice. So the session sends `PUT /:/scrobble` at a track end only when no timeline answer for that track said `playbackState: 'complete'`. A skip scrobbles nothing. A failed report or scrobble does not stop playback.

`server.timeline` is now a POST and `server.scrobble` a PUT for every caller, video included (probe row 19: GET and POST give the same answer). The `music` ui-check scenario answers the timeline and scrobble requests.

Checks: check.sh (tsc) and `node tools/ui-check.mjs music` pass. Two tests passed when first written, because the behaviour was already true: "a counted track is not scrobbled" and "failed reports do not stop playback".

Review fixes (`023bae0`, `649ef0f`):
- The 10 s `playing` reports count toward that check: one past 90 % already counts the play.
- Previous on a paused track sends a `playing` report.
- `Server.scrobble` rejects on failure, so the detail page's watched toggle still logs a failure. The music session catches its own scrobble and logs it.
