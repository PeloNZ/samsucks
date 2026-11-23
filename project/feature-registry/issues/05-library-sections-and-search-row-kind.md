# 05: Library sections and search row kind

Status: resolved
Blocked by: 01, 04

## What to build

A section type declares its Plex item type number, its count noun, its tile kind and its library screen id. The registry answers `section(dir)` with that entry, or `null`. The library screen reads item type number, noun and tile kind from the entry, and the poster prefetch uses the tile kind's size from `kinds`. `openLibrary` opens the screen the section entry names. An item type may also declare a row tile kind, and search reads it in place of its episode check.

Movies & TV declares `movie` (item type 1, "movies", `grid`, `library`) and `show` (2, "shows", `grid`, `library`). Its row kind is `episode` for episode hubs and `poster` otherwise. The library still says "N movies" or "N shows", and search still uses the wide episode tile for episode hubs.

Spec: `project/feature-registry/spec.md` (Movies & TV feature, Core changes, Movies & TV descriptor tests).

## Acceptance criteria

- [ ] Tests are written and seen failing first.
- [ ] `section({ type: 'show' })` gives item type 2, noun "shows", kind `grid`, screen `library`.
- [ ] `section({ type: 'movie' })` gives item type 1, noun "movies"; an undeclared type gives `null`.
- [ ] Search picks the `episode` row kind for an episode hub and `poster` for a movie hub, from the type entry.
- [ ] The library screen has no `show` or `movie` comparison and no fixed 216x324 left.
- [ ] No fixed video type list is left in library or search.
- [ ] Library count and search rows look the same as before on the desktop build.
- [ ] `tsc -p jsconfig.json` has zero errors; `./scripts/dev.sh ./scripts/check.sh` passes.

## Answer

`registry.section(dir)` returns `{ itemType, noun, kind, screen }` or `null`. Movies & TV declares `movie` (1, "movies") and `show` (2, "shows"), both `grid` and `library`, and row kinds `episode` (episode) and `poster` (movie, show, season, clip). `nav.libraryRoute` uses the section entry screen id. The library screen reads item type, noun and prefetch size from the registry; search reads `registry.type(hub.type)?.rowKind` and falls back to `poster`. Commits aa5f777..8b60f7b. `check.sh` passes.

Note: no desktop check ran (`ui-check.mjs` has only `users`, `pin` and `settings` scenarios). Library and search screens have no unit test (DOM code).
