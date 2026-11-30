# 10: Artist album grid scrolls with focus

Status: ready-for-agent
Blocked by: None (can start immediately)
Spec: `project/music-polish/spec.md`
User stories: 56–57

## What to build

On an artist with many albums (Deftones), focus moves below the screen and the grid does not scroll. The artist page's album grid must scroll so that the focused row stays on screen, as the Albums library grid does.

## Acceptance criteria

- [ ] A test that fails because of the bug comes first: focus moves to a row below the screen and the grid does not move.
- [ ] The grid scrolls down when focus moves below the screen.
- [ ] The grid scrolls back when focus moves up.
- [ ] Tests drive the public interface (key actions, session, screens through the fake DOM). Mocks only at `fetch`, the audio player, the clock and the store. Expected values come from the spec and the fixtures.
- [ ] Performance rules hold: animate only `transform` and `opacity`; pooled tiles, no DOM nodes made while scrolling; exact image sizes; body text at least 28 px; every CSS feature works on Chromium 56.
- [ ] `./scripts/dev.sh ./scripts/check.sh` passes.

## Notes

Bench in ticket 12.
