# 05: Up next columns line up

Status: ready-for-agent
Blocked by: None (can start immediately)
Spec: `project/music-polish/spec.md`
User stories: 42–43

## What to build

In the now-playing Up next list, the artist name moves with the width of the track time (seen on *Around the Fur*, tracks 3 and 4). Every column must start at the same x on every row. Fix it in the shared row layout with fixed column widths (or a fixed-width time column), not with a per-row correction.

## Acceptance criteria

- [ ] A test that fails because of the bug comes first: rows with track times of different widths put the artist column at different x.
- [ ] Every column starts at the same x on every row, whatever the width of the track time.
- [ ] Tests drive the public interface (key actions, session, screens through the fake DOM). Mocks only at `fetch`, the audio player, the clock and the store. Expected values come from the spec and the fixtures.
- [ ] `./scripts/dev.sh ./scripts/check.sh` passes.
