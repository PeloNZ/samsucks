# 06: About text keeps its paragraphs

Status: ready-for-agent
Blocked by: None (can start immediately)
Spec: `project/music-polish/spec.md`
User stories: 44–47

## What to build

The shared About part splits the text on `\n` into paragraph elements with a half-line margin between them, and drops empty paragraphs. This covers the artist bio box, the full-text panel and About this album. The bios use a single `\n` between paragraphs (Smashing Pumpkins 12, Black Sabbath 11, Chelsea Wolfe 8).

## Acceptance criteria

- [ ] The artist bio box shows one paragraph per line of the source text.
- [ ] The full-text panel shows the same paragraphs.
- [ ] About this album shows its paragraphs the same way.
- [ ] Paragraphs have a half-line gap; empty paragraphs are dropped.
- [ ] The layout works on Chromium 56.
- [ ] Tests use the bio fixtures and count paragraphs from the source text.
- [ ] Tests drive the public interface (key actions, session, screens through the fake DOM). Mocks only at `fetch`, the audio player, the clock and the store. Expected values come from the spec and the fixtures.
- [ ] `./scripts/dev.sh ./scripts/check.sh` passes.
