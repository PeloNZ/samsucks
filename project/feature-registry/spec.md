# Feature registry

Status: ready-for-agent
Size: M
Depends on: refactor slices 5 (item presentation), 6 (tile pool) and 7 (playback session) in `project/refactor/spec.md`. All are merged (refactor tickets 16, 17, 19 resolved).

Terms: in this spec, "plugin" means a **feature module**: an ES module bundled at build time (ADR 0001). The app has no runtime plugins.

## Problem Statement

The app knows only movies and TV. That knowledge sits in fixed lists in six places: the server's section and hub filters, the presentation type table, the open and play rules in navigation, the library screen's type number and count noun, the search row tile kind, and the tile sizes. To add photos or music, a developer must find and edit every list. A missed list gives a section that does not show, a hub that is dropped, or an item that opens the wrong screen. Nothing checks that the lists agree.

ADR 0003 says to build the registry when the second feature comes. Photos and music are next (roadmap ticket 02). Both need one interface to plug into.

## Solution

A feature module describes what it adds: section types, hub types, item types (presentation, row tile kind, open route, play route), tile kinds, library screens and remote keys. One ordered list names the features in the build. A pure feature registry is built from that list. Every place that holds a fixed list today asks the registry instead.

Movies & TV becomes the first and only feature module in the list. The viewer sees no change. The photos and music specs each add one module and one list line.

## User Stories

Viewer (no change):
1. As a viewer, I want my movie and TV sections in the nav bar in the same order as today, so that the move to the registry changes nothing I see.
2. As a viewer, I want Home hubs to show the same rows as today, so that Continue Watching and Recently Added stay.
3. As a viewer, I want a clip to start playing when I select it, so that trailers and extras still play at once.
4. As a viewer, I want Play on a show or a season to open its detail screen and start the next episode, so that "play the show" still works.
5. As a viewer, I want Enter on a movie or episode to open its detail screen, so that I can read about it before I play.
6. As a viewer, I want Play on a movie or episode to start the player, so that playback works as today.
7. As a viewer, I want tiles to show the same art, title, subtitle, badge and progress bar as today, so that nothing looks different.
8. As a viewer, I want the library screen to say "N movies" or "N shows" as today, so that the count reads the same.
9. As a viewer, I want episode hubs in search to use the wide episode tile, so that search looks the same.
10. As a viewer, I want music and photo sections to stay hidden, so that I never open a section the app cannot show.
11. As a viewer, I want an item of an unknown type in a mixed hub left out of the row, so that I never select a tile that does nothing.
12. As a viewer, I want rows and grids to scroll as smoothly as today, so that the registry costs no frame time.

Feature author:
13. As a feature author, I want to add a feature by writing one module and adding one line to the feature list, so that I do not search the code for fixed lists.
14. As a feature author, I want to declare the Plex section types my feature shows, so that the server keeps those sections and the nav bar lists them.
15. As a feature author, I want to declare the hub types my feature shows, so that Home and search keep those hubs.
16. As a feature author, I want to declare presentation overrides (art, title, subtitle, badge) per item type, so that tiles and the hero show my items correctly.
17. As a feature author, I want the core presentation defaults to apply to any field I do not override, so that I write only what differs.
18. As a feature author, I want to declare the row tile kind per item type, so that search and hub rows pick the right tile.
19. As a feature author, I want to declare the open route and the play route per item type, so that Enter and Play go to the right screen.
20. As a feature author, I want a route to name a screen by id and not import it, so that my module stays pure and has no import cycle.
21. As a feature author, I want to declare, per section type, the Plex item type number, the count noun, the tile kind and the library screen id, so that the library screen fits my items.
22. As a feature author, I want to add a tile kind with its size and grid columns, so that albums and photos can get a square tile later.
23. As a feature author, I want the grid and the poster prefetch to use the tile kind's size, so that images come at the exact on-screen pixel size.
24. As a feature author, I want to declare extra remote keys (Tizen key name, key code, action), so that the app registers them at boot and maps them to actions.
25. As a feature author, I want to give a global key handler that runs when the top screen does not handle a key, so that music can pause from any screen later.
26. As a feature author, I want the registry to throw when two features claim the same section type, hub type, item type or tile kind, so that a clash fails the tests and not the TV.
27. As a feature author, I want the registry to throw when a feature redefines a core tile kind, so that I cannot change the poster size by accident.
28. As a feature author, I want the registry to keep the feature list order, so that nav order and key handler order are predictable.
29. As a feature author, I want to test my descriptor with plain Node tests and no DOM, so that tests run fast in the dev container.

Maintainer:
30. As a maintainer, I want navigation to stay the one place that opens screens, so that the CLAUDE.md rule holds.
31. As a maintainer, I want the presentation module to stay pure, so that its tests need no fakes.
32. As a maintainer, I want the server module to keep no UI imports, so that it stays the Plex adapter only.
33. As a maintainer, I want an unknown route id to log a warning and open nothing, so that a typo shows in the TV log and does not crash.
34. As a maintainer, I want `tsc` to type the descriptor shape, so that a missing field fails `check.sh`.

## Implementation Decisions

Layout and dependency direction
- One module per feature. One ordered list module imports them and builds the registry. List order is nav order for features.
- A feature descriptor is pure data and pure functions. It imports no screen, router, session or DOM helper. It may import pure helpers (format functions).
- Routes are data: a route names a screen id and carries the item and options. Navigation holds the one table from screen id to screen constructor and pushes the screen. Navigation stays the only place that opens screens.
- Presentation, the Plex server module, navigation, the library screen, search, Home's nav bar, tile sizes, key setup at boot and the global key handler import the registry. None of them import a feature module directly.
- Building the registry is pure computation at import and touches no global. A clash throws, so `test/imports.test.mjs` catches it too.

Registry shape (the shape approved in the seam question; trim of the full typedef):
```js
createRegistry(features) -> {
  features,                        // in list order
  acceptsSection(dir) -> bool      // dir.type is a section type of some feature
  acceptsHub(hub) -> bool          // hub.type is a hub type of some feature
  type(itemType) -> TypeEntry | null
  section(dir) -> SectionEntry | null
  kinds -> { [kind]: { w, h, cols? } }   // core kinds plus feature kinds
  keys -> [{ name, code, action }]       // all features' extra remote keys
  onKey(action) -> bool            // feature global handlers in list order; first true wins
}
// TypeEntry:    { art?, title?, subtitle?, badge?, rowKind?, open(item) -> Route | null, play?(item, opts) -> Route | null }
// SectionEntry: { itemType: number | null, noun: string, kind: string, screen: string }
// Route:        { screen: string, item, opts? }
// Feature:      { id, sections?, hubTypes?, types?, kinds?, keys?, onKey? }
```

Movies & TV feature
- Section types `movie` (item type 1, noun "movies", kind `grid`, screen `library`) and `show` (2, "shows", `grid`, `library`).
- Hub types: `movie`, `show`, `episode`, `season`, `mixed`, `clip` (today's list).
- Item types `movie`, `show`, `season`, `episode`, `clip`. Presentation overrides move from the presentation table unchanged.
- Routes keep today's rules: `clip` open is the play route; `show` and `season` play go to `detail` with autoplay; other open goes to `detail`; other play goes to `player`.
- Row kind: `episode` for episode hubs; `poster` otherwise.
- No keys, no global key handler, no new tile kind. These interface parts have no real consumer until photos or music; fake descriptors test them.

Core changes
- Presentation keeps its defaults, meta line and clear-logo rule. It reads type overrides from the registry instead of its own table. Its signature and output do not change.
- Server: `sections()` and the hub filters use `acceptsSection` and `acceptsHub`. Items in a `mixed` hub whose type has no entry are removed before the hub is returned. A hub left empty is dropped.
- Navigation: `openItem` and `playItem` ask the type entry for a route and push the screen from the table. No type checks stay in navigation. `openLibrary` uses the section entry's screen id.
- Library screen: reads item type number, noun and tile kind from the section entry. The poster prefetch uses the kind's size, not fixed numbers.
- Search: row kind from the type entry.
- Tiles: the size table is the registry's `kinds`.
- Keys: boot passes the registry keys to key registration and the key map. The router's global key handler (the unused second argument of `router.init`) calls `registry.onKey`.

Done when
- No fixed video type list is left in server, navigation, library or search.
- `tsc -p jsconfig.json` has zero errors with the descriptor typedefs.
- `./scripts/dev.sh ./scripts/check.sh` passes.

## Testing Decisions

- A good test drives the public interface with a worked example and checks the result. It does not check how the registry stores entries. Expected values come from the worked examples below, not from the descriptor code.
- Mock only at the system boundary: fake `fetch` for the server. Registry tests pass plain fake descriptors. No DOM.
- Prior art: `test/present.test.mjs` (pure, worked examples), `test/pool.test.mjs` (no DOM, no mocks), `test/server.test.mjs` (fake `fetch`), `test/imports.test.mjs`.

Registry (new test file, fake descriptors):
- `acceptsSection` is true for a declared section type and false for `artist`.
- `acceptsHub` is true for a declared hub type and false for an undeclared one.
- `type('x')` returns the declaring feature's entry; an undeclared type returns `null`.
- Two features that declare the same item type throw, and the message names both feature ids and the type. The same for section type, hub type and tile kind.
- A feature that declares `poster` as a tile kind throws.
- `kinds` holds the four core kinds plus a feature kind.
- `keys` holds both features' keys in list order.
- `onKey`: the first feature handler that returns true stops the chain; none true returns false.

Movies & TV descriptor (route worked examples):
- `clip` open gives the `player` route.
- `show` play and `season` play give the `detail` route with autoplay.
- `movie` open gives `detail`; `episode` play gives `player`.
- `section({ type: 'show' })` gives item type 2, noun "shows", kind `grid`, screen `library`.

Guards:
- `test/present.test.mjs` passes unchanged. It guards the move of the video presentation entries.
- `test/server.test.mjs`: a fake `/library/sections` with `movie`, `show`, `artist` and `photo` gives only `movie` and `show`; a `mixed` hub with a movie and an `artist` item keeps only the movie.

Perf gate (presentation is on the scroll path):
- `__bench` on the NU7090 before and after, same build type: home poster row `right` ×12 at 250 ms, library grid `down` ×15 at 250 ms. 3 runs each, take the median. p95 must not rise above the baseline median.

## Out of Scope

- The photos feature module and the photo screens. A separate spec.
- Music, and the now-playing slot that stops one playback when another starts. A separate spec.
- Runtime plugin loading, or a second media backend (ADR 0001, ADR 0004).
- Home hub ordering or new hub layouts.

## Further Notes

- Edit `GLOSSARY.md`: add **Feature module** (avoid: plugin, extension) and **Feature registry**. Change **Tile kind**: core kinds are fixed; a feature may add kinds.
- Edit `CLAUDE.md` Architecture: add one bullet for the feature list and registry. Keep the `nav.js` rule and add that routes name screens by id.
- Record the route-by-id decision as ADR 0006 (descriptors are pure; navigation owns the screen table). It follows ADR 0003.
- The interface is shaped from one real feature plus the roadmap ticket 02 research on photos and music. The photos spec is its first real test; expect small changes there.

