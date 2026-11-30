# 03: Play/Pause on every Play button

Status: ready-for-agent
Blocked by: 02
Spec: `project/music-polish/spec.md`
User stories: 24–30

## What to build

Every other Play button reads `isSource` and the session state and redraws on `onChange`, as the album page button does after ticket 02: the artist page hero, the playlist page, station tiles, Discover entries that play a source, and now-playing's Play/Pause button. Each shows Pause when its source is the session's source and the state is not `paused`; otherwise Play. The artist page Play matches only an `artist` source for that artist: an album of that artist that plays from the album page leaves it at Play.

## Acceptance criteria

- [ ] The artist page Play shows Pause while that artist plays from that button, and toggles.
- [ ] The artist page Play stays Play while one of the artist's albums plays from the album page.
- [ ] The playlist page Play shows Pause while that playlist plays, and toggles.
- [ ] A station's Play shows Pause while that station plays, and toggles.
- [ ] Each button shows Play while another source plays.
- [ ] Now-playing's Play/Pause and every page Play button agree.
- [ ] Every button changes when the state changes from a media key or from now-playing.
- [ ] Tests drive the public interface (key actions, session, screens through the fake DOM). Mocks only at `fetch`, the audio player, the clock and the store. Expected values come from the spec and the fixtures.
- [ ] `./scripts/dev.sh ./scripts/check.sh` passes.

## Notes

Key and session work: no TV `__bench`.
