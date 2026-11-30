# 07: Similar albums as a full-width grid

Status: ready-for-agent
Blocked by: None (can start immediately)
Spec: `project/music-polish/spec.md`
User stories: 48–53

## What to build

Similar albums leave the album page's right column and become a full-width pooled grid under the album, with the Albums library grid tile kind and size. The grid starts below the screen. The page scrolls by `transform` when focus enters or leaves the grid. Down from the last track or from the bottom of the right column enters the grid's top row. Up from the top row returns to the focus held before. Back from the grid returns focus to the Play button and scrolls the page back.

## Acceptance criteria

- [ ] Similar albums show as a full-width grid below the album, with tiles the size of the Albums library grid.
- [ ] Down from the last track enters the grid and scrolls it into view.
- [ ] Down from the bottom of the right column enters the grid.
- [ ] Up from the grid's top row returns focus to where it was above.
- [ ] Back from the grid puts focus on Play and scrolls back to the top.
- [ ] OK on a tile opens that album, as before.
- [ ] Tests drive the public interface (key actions, session, screens through the fake DOM). Mocks only at `fetch`, the audio player, the clock and the store. Expected values come from the spec and the fixtures.
- [ ] Performance rules hold: animate only `transform` and `opacity`; pooled tiles, no DOM nodes made while scrolling; exact image sizes; body text at least 28 px; every CSS feature works on Chromium 56.
- [ ] `./scripts/dev.sh ./scripts/check.sh` passes.

## Notes

Bench in ticket 12.
