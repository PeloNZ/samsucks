# 04: Tile kinds from the registry

Status: resolved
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

## Answer

`registry.kinds` holds the four fixed core kinds plus feature kinds (`{ w, h, cols? }`). A core-kind redeclaration or a duplicate kind throws, naming the ids and the kind. `tile.js`, `row.js` and `grid.js` read sizes from the registry; the `KINDS` table is gone. Core sizes are unchanged. Glossary **Tile kind** updated. Commits 45f5150..1c0f519 plus a rename of `columns` to `cols` to match the spec. `check.sh` passes.

Note: no test covers the tile, row and grid change (they need a DOM). Nothing reads `cols` yet. `screens/library.js` still has the fixed 216x324 prefetch; ticket 05 removes it.
