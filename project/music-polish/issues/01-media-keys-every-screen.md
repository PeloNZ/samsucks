# 01: Media keys on every screen

Status: ready-for-agent
Blocked by: None (can start immediately)
Spec: `project/music-polish/spec.md`
User stories: 1–12

## What to build

The remote's media keys control music from every screen except the video player. The music key handler moves from the router's global handler into the router's before-screen hook, so a screen that uses a media key can no longer block it. The handler takes `play`, `pause`, `stop`, `playpause`, `ff`, `rw`, `nexttrack` and `prevtrack` while music plays or is paused. The video player keeps every media key: the router exposes a flag on the top screen (for example `ownsMediaKeys: true`), and the music handler does not import the player screen.

While music is stopped, the hook takes no key. The top screen gets `play`/`playpause` first, so Play on a focused movie or episode tile still plays it. If no screen takes it, the global handler resumes the stored queue in place and does not open now-playing. Stop calls the session's `stop()`; the stored queue stays, and the chip shows it as resumable. Music screens remove their own media-key handling. The chip's key handling stays in the global handler.

## Acceptance criteria

- [ ] Play/Pause, Play and Pause pause and resume music on every screen.
- [ ] Stop stops music on every screen; the chip then shows the stored queue.
- [ ] Next, Previous, FF and RW act on music on every screen; FF and RW seek 10 s.
- [ ] A screen that takes a media key for itself no longer blocks the key while music plays or is paused.
- [ ] With music stopped, Play on a focused movie or episode tile plays the video.
- [ ] With music stopped and no screen taking it, Play or Play/Pause resumes the stored queue and the screen stays the same.
- [ ] The video player keeps every media key while music is stopped, playing or paused.
- [ ] The chip updates after each media key.
- [ ] Tests run key actions through `router.init` with the music handler as the before-screen hook, for each key with music playing, paused and stopped, for a screen that takes Play, and for a top screen flagged as the video player.
- [ ] Tests drive the public interface (key actions, session, screens through the fake DOM). Mocks only at `fetch`, the audio player, the clock and the store. Expected values come from the spec and the fixtures.
- [ ] `./scripts/dev.sh ./scripts/check.sh` passes.

## Notes

Key and session work: no TV `__bench`.
