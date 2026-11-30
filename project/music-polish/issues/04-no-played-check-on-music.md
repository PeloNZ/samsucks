# 04: Remove the ✓ from music tiles

Status: ready-for-agent
Blocked by: None (can start immediately)
Spec: `project/music-polish/spec.md`
User stories: 40–41

## What to build

Music tiles (albums and other music item types) show no played ✓. The music feature module declares its own badge (none) instead of the shared `watchedBadge`. Movie and TV tiles keep the ✓ and unwatched counts.

## Acceptance criteria

- [ ] Album and other music tiles show no ✓ after they are played.
- [ ] Movie and episode tiles keep the ✓ and unwatched counts.
- [ ] Tests check presentation through the registry for music and video items.
- [ ] Tests drive the public interface (key actions, session, screens through the fake DOM). Mocks only at `fetch`, the audio player, the clock and the store. Expected values come from the spec and the fixtures.
- [ ] `./scripts/dev.sh ./scripts/check.sh` passes.

## Notes

Bench in ticket 12.
