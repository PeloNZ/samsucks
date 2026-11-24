# 18: Tracks the TV cannot play

Status: ready-for-agent
Blocked by: 07

## What to build

A track the TV cannot decode (for example ALAC) plays through a server transcode to MP3 or AAC. A track that fails anyway shows a message and the queue moves on.

- The music direct-play list decides: a track outside it asks the server for a transcode. Direct play stays the default (Q9).
- The transcode path and client profile come from the ticket 01 result. Send `X-Plex-Platform=Samsung` and run `/decision` first if the result says so.
- A playback error shows "Can't play on this device" and goes to the next item.
- When every item in a row fails, playback stops and the message stays.

Spec: `project/music/spec.md` (Playback, decision Q9).

## Acceptance criteria

- [ ] Tests are written and seen failing first with the fake server: a track outside the list asks for a transcode; a track inside the list direct plays; an error skips; a run of errors stops.
- [ ] The message "Can't play on this device" shows on an error.
- [ ] An ALAC track plays on the NU7090 (a human checks this and records it in the ticket).
- [ ] Every new web API works in Chromium 56.
- [ ] `tsc -p jsconfig.json` has zero errors; `./scripts/dev.sh ./scripts/check.sh` passes.
