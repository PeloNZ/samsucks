# 03: Server keeps only registered sections and hubs

Status: resolved
Blocked by: 01

## What to build

A feature declares the Plex section types and hub types it shows. The registry answers `acceptsSection(dir)` and `acceptsHub(hub)`. The server module uses them in place of its fixed lists, so it keeps only sections and hubs that some feature declares. Items in a `mixed` hub whose type has no entry are removed before the hub is returned, and a hub left empty is dropped. The server module keeps no UI imports.

Movies & TV declares section types `movie` and `show`, and hub types `movie`, `show`, `episode`, `season`, `mixed` and `clip`. Music and photo sections stay hidden.

The registry throws when two features declare the same section type or the same hub type. The message names both feature ids and the type.

Spec: `project/feature-registry/spec.md` (Server, Guards, Registry tests).

## Acceptance criteria

- [ ] Tests are written and seen failing first.
- [ ] `acceptsSection` is true for a declared section type and false for `artist`.
- [ ] `acceptsHub` is true for a declared hub type and false for an undeclared one.
- [ ] Two features that declare the same section type throw, naming both ids and the type. The same for hub type.
- [ ] Server test with a fake `fetch`: `/library/sections` holding `movie`, `show`, `artist` and `photo` gives only `movie` and `show`.
- [ ] Server test with a fake `fetch`: a `mixed` hub with a movie and an `artist` item keeps only the movie; a hub left empty is dropped.
- [ ] No fixed video type list is left in the server module.
- [ ] `tsc -p jsconfig.json` has zero errors; `./scripts/dev.sh ./scripts/check.sh` passes.

## Answer

Features declare `sections` (keyed by section type) and `hubTypes`. The registry answers `acceptsSection` and `acceptsHub` and throws on a duplicate section or hub type, naming both ids. `server.js` uses one `keepHubs` for hubs, section hubs and search: it keeps accepted hubs, removes `mixed` items with no type entry, drops empty hubs and resets `size`. Commits 35ae1d1..fbb1b93. `check.sh` passes.

Note: the `/library/sections` server test passed before the change (the old fixed list gave the same result), so it is a regression guard. The Movies & TV `acceptsSection` test was the red one. The Plex spec 1.2.3 lists no section or hub type values; `artist` and `photo` are marked unofficial in the test.
