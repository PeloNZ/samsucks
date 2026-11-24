# 16: Timeline and scrobble

Status: ready-for-agent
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

- [ ] Tests are written and seen failing first with the fake server and a fake clock: a report on play, pause and stop; a report every 10 s; scrobble at track end and not on a skip.
- [ ] Each report holds `playQueueItemID`.
- [ ] A failed report does not stop playback.
- [ ] Every new web API works in Chromium 56.
- [ ] `tsc -p jsconfig.json` has zero errors; `./scripts/dev.sh ./scripts/check.sh` passes.
