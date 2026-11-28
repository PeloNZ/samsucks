# 10: Music remote keys

Status: resolved
Blocked by: 06

## What to build

The remote's media keys control music on every screen.

- Play/Pause toggles music.
- FF and RW seek 10 s.
- `MediaTrackNext` and `MediaTrackPrevious` skip a track.
- Keys register with `registerKeyBatch` only, after a `getSupportedKeys()` check. The app never registers Back, the arrows, Enter, Exit or volume keys. ChannelUp and ChannelDown stay registered for Library paging.
- The key handlers do not call `preventDefault()`.
- The basic remote sends track keys only on a long press of FF/RW, and the Smart Remote does not send them. The now-playing buttons (ticket 08) are the main control.
- While a video plays, the keys act on the video as today.
- Arrow keys apply at most once per frame, as in `input.js`.

Spec: `project/music/spec.md` (Keys, decision Q7). Facts: `project/music/samsung-tv-design-rules.md`.

## Acceptance criteria

- [x] Tests are written and seen failing first for the key-to-action map and for the registration list.
- [x] Play/Pause toggles on every screen while music plays.
- [x] FF and RW seek 10 s; the seek stays inside the track.
- [x] Track keys skip next and previous.
- [x] No key outside the media set is registered.
- [x] Desktop keys (`project/desktop-keys`) map to the same actions.
- [x] Every new web API works in Chromium 56.
- [x] `tsc -p jsconfig.json` has zero errors; `./scripts/dev.sh ./scripts/check.sh` passes.

## Answer

Music keys work on every screen. The router takes an optional priority handler that runs before the top screen; `boot()` passes it `musicKeys.onKey` from `app/js/music/keys.js`. The handler takes a key only while music plays or is paused. A video stops music, so during video the player gets its keys as before.

- Play/Pause toggles; FF and RW seek 10 s, clamped to 0 and the track length; `nexttrack` and `prevtrack` skip.
- The remote's MediaTrackNext (10233) and MediaTrackPrevious (10232) map to `nexttrack` and `prevtrack`. Desktop N and B send the same actions (README).
- `registerKeys` calls `getSupportedKeys()`, then one `registerKeyBatch` with the supported keys only. It never calls `registerKey` and never registers Back, the arrows, Enter, Exit or volume keys. ChannelUp and ChannelDown stay registered, so the TV remote pages the Library grids (user decision 2026-11-29; Samsung lists no forbidden keys, `samsung-tv-design-rules.md` §1.3).
- The music handler never calls `preventDefault`; `input.js` still does for mapped keys.
- MediaPlay and MediaPause do not act on music; only the keys above do.

Checks: check.sh (tsc) and `node tools/ui-check.mjs music` pass. The ui-check additions and the `app.js` wiring were not seen red first.

Review fixes (`023bae0`): Colour, Info and digit keys stay registered because other screens use them. The router hook is now `beforeScreenKey`. `test/music-keys.test.mjs` drives the real session with a fake server and player. A new test checks that media keys act on the video while a video plays.
