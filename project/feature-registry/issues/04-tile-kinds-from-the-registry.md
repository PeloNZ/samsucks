# 04: Tile kinds from the registry

Status: ready-for-agent
Blocked by: 01

## What to build

The registry exposes `kinds`: the four core kinds (`poster`, `wide`, `grid`, `episode`) with their sizes, plus any kind a feature adds. A feature kind has a width, a height and optional grid columns. Tiles and the grid read sizes from `kinds` in place of their own size table, so a later feature can add a square tile for albums or photos. Images stay at the exact on-screen pixel size. Movies & TV adds no kind, so sizes and layout do not change.

The registry throws when two features declare the same tile kind, and when a feature redefines a core kind.

Edit `GLOSSARY.md` **Tile kind**: core kinds are fixed; a feature may add kinds.

Spec: `project/feature-registry/spec.md` (Tiles, Registry tests).

## Acceptance criteria

- [ ] Tests are written and seen failing first, with fake descriptors and no DOM.
- [ ] `kinds` holds the four core kinds plus a fake feature kind.
- [ ] A feature that declares `poster` as a tile kind throws.
- [ ] Two features that declare the same tile kind throw, naming both ids and the kind.
- [ ] Tile and grid code reads sizes from the registry; no size table is left in them.
- [ ] Core kind sizes are unchanged (poster 220x330, wide 400x225, grid 216x324, episode 384x216).
- [ ] `GLOSSARY.md` **Tile kind** is updated.
- [ ] `tsc -p jsconfig.json` has zero errors; `./scripts/dev.sh ./scripts/check.sh` passes.
