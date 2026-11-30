# 09: Playing album mark

Status: ready-for-agent
Blocked by: 04, 07
Spec: `project/music-polish/spec.md`
User stories: 31–39

## What to build

The session and its facade gain `currentAlbumKey()`: the album `ratingKey` (the current track's `parentRatingKey`) while playing or paused, else null. It changes only through `onChange`.

A partly transparent overlay, drawn from the chip's quarter-note icon, shows on every cover of the album that holds the current track. The overlay exists in each pooled tile and toggles a class: a tile sets or clears it when it binds an item and when `onChange` fires. Surfaces: the Albums library grid, Discover rows, Search, the artist page album tabs and Latest release, the album strip, and Similar albums (the grid from ticket 07). Playlist, station and artist tiles get no mark.

## Acceptance criteria

- [ ] The mark shows on the playing album's cover on every surface listed above.
- [ ] The mark stays while the album is paused and goes after Stop.
- [ ] The mark moves when the track changes to another album.
- [ ] The mark is partly transparent, so the cover stays visible.
- [ ] No tile makes a DOM node while scrolling.
- [ ] Session tests cover `currentAlbumKey` across a track change to another album and after stop.
- [ ] Tests drive the public interface (key actions, session, screens through the fake DOM). Mocks only at `fetch`, the audio player, the clock and the store. Expected values come from the spec and the fixtures.
- [ ] Performance rules hold: animate only `transform` and `opacity`; pooled tiles, no DOM nodes made while scrolling; exact image sizes; body text at least 28 px; every CSS feature works on Chromium 56.
- [ ] `./scripts/dev.sh ./scripts/check.sh` passes.

## Notes

Bench in ticket 12.
