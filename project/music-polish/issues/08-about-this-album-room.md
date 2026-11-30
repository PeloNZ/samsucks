# 08: About this album fills the right column

Status: ready-for-agent
Blocked by: 07
Spec: `project/music-polish/spec.md`
User stories: 54–55

## What to build

With Similar albums gone from the right column, About this album takes the space. The text stays at 28 px; the box shows more lines.

## Acceptance criteria

- [ ] About this album fills the right column.
- [ ] The text stays at 28 px.
- [ ] The box shows more lines than before, and the full-text panel still opens for a long text.
- [ ] Tests drive the public interface (key actions, session, screens through the fake DOM). Mocks only at `fetch`, the audio player, the clock and the store. Expected values come from the spec and the fixtures.
- [ ] Performance rules hold: animate only `transform` and `opacity`; pooled tiles, no DOM nodes made while scrolling; exact image sizes; body text at least 28 px; every CSS feature works on Chromium 56.
- [ ] `./scripts/dev.sh ./scripts/check.sh` passes.

## Notes

Bench in ticket 12.
