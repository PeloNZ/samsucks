# Rank the roadmap

Type: grilling
Status: resolved
Blocked by: 03, 04

## Question

Rank the items that are not built: playback info panel, library views and filters, photos, music and UI changes. Plex users and rating limits, the refactor slices and the feature registry are built. Read the sizes from `project/refactor/spec.md` and the feature specs.

Rank every item by household value. Give each a size (S/M/L) and a depends-on list. Choose the top three, which get a `project/<slug>/` scope note. Rewrite `TODO.md` as the result.

## Answer

`TODO.md` is the ranked list: 1 library sort direction and filters (M), 2 playback info panel (M), 3 photo library (M), 4 music (L), 5 UI changes (S prototype). Scope notes: `project/library-filters/scope.md`, `project/playback-info/scope.md`, `project/photos/scope.md`.

- Music ranks after photos but does not depend on them. It depends on a TV spike.
- The TV close-out (users-ratings live checks and tickets, registry perf gate) stays in its own tickets, not in `TODO.md`.
- Removed from `TODO.md`: upstream PRs, "Explore the Plex API" and the architecture review.
