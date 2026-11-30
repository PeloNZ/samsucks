# 11: Left on Discover opens Home

Status: ready-for-agent
Blocked by: None (can start immediately)
Spec: `project/music-polish/spec.md`
User stories: 58–60

## What to build

On the Music screen, Left on the tab row at Discover (the first tab) resets the router stack to Home (Movies and TV) through `nav.js`. Left inside Discover rows still moves through the row.

## Acceptance criteria

- [ ] Left on the Discover tab opens Home at once.
- [ ] Back from that Home works as Back on Home always does.
- [ ] Left inside Discover rows still moves through the row.
- [ ] Tests drive the public interface (key actions, session, screens through the fake DOM). Mocks only at `fetch`, the audio player, the clock and the store. Expected values come from the spec and the fixtures.
- [ ] `./scripts/dev.sh ./scripts/check.sh` passes.
