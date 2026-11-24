# 10: Music remote keys

Status: ready-for-agent
Blocked by: 06

## What to build

The remote's media keys control music on every screen.

- Play/Pause toggles music.
- FF and RW seek 10 s.
- `MediaTrackNext` and `MediaTrackPrevious` skip a track.
- Keys register with `registerKeyBatch` only, after a `getSupportedKeys()` check. The app never registers Back, the arrows, Enter, Exit, volume or channel keys.
- The key handlers do not call `preventDefault()`.
- The basic remote sends track keys only on a long press of FF/RW, and the Smart Remote does not send them. The now-playing buttons (ticket 08) are the main control.
- While a video plays, the keys act on the video as today.
- Arrow keys apply at most once per frame, as in `input.js`.

Spec: `project/music/spec.md` (Keys, decision Q7). Facts: `project/music/samsung-tv-design-rules.md`.

## Acceptance criteria

- [ ] Tests are written and seen failing first for the key-to-action map and for the registration list.
- [ ] Play/Pause toggles on every screen while music plays.
- [ ] FF and RW seek 10 s; the seek stays inside the track.
- [ ] Track keys skip next and previous.
- [ ] No key outside the media set is registered.
- [ ] Desktop keys (`project/desktop-keys`) map to the same actions.
- [ ] Every new web API works in Chromium 56.
- [ ] `tsc -p jsconfig.json` has zero errors; `./scripts/dev.sh ./scripts/check.sh` passes.
