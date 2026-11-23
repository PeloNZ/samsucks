# Roadmap map

Label: `wayfinder:map`

## Destination

`TODO.md` rewritten as a ranked list (one line each: scope, size S/M/L, depends-on), plus a `project/<slug>/` folder with a scope note for each of the top three items.

## Notes

- Rank by value to the household (a family with kids). Users + ratings is the stated top need.
- The fork is the main line. Nothing goes upstream.
- Read `GLOSSARY.md`, ADR 0001, 0003 and 0004 before any ticket. Grilling tickets also use the grilling and domain-modeling skills.
- The refactor slices, Plex users and rating limits, and the feature registry are built. Ranking covers only the items not yet built.
- Each feature gets its own Plex API research. There is no general "explore the Plex API" item.

## Decisions so far

<!-- one line per resolved ticket: [title](issues/NN-slug.md): gist -->

- [Plex users and rating limits: what the API needs](issues/01-plex-users-ratings-api.md): size M; the server enforces rating limits (one bypass report to test); needs a per-user token store, a picker, and a PIN pad.
- [Music and photos: Plex API and Tizen playback limits](issues/02-music-photo-playback-tizen.md): photos M (can ship first), music L (no gapless; screen saver and background risks untested on the TV); both need the item-presentation and playback-session refactors first. Split into `project/music/` and `project/photos/`, each with a scope note and research.
- [Item-presentation and playback-session refactors: scope](issues/05-refactor-scope.md): moved to the refactor map, `project/refactor/map.md`; all 8 slices are built.
- [Playback info panel: scope](issues/03-playback-info-panel-scope.md): size M; `info` opens a read-only panel (mode, streams, bitrate, transcode reason); dev builds add counters, transcode speed and a `red`-key log dump; no setting.
- [Library views and filters: scope](issues/04-library-view-filter-scope.md): size M; green flips sort direction, blue opens a filter panel (unwatched, genre, rating, collection; all combine); choices stored per user and library; first ticket is a live Plex check.
- [Users and rating limits: scope](issues/06-users-ratings-scope.md): size M; scoped in `project/users-ratings/spec.md` and built; waits for the live Plex checks and a human TV check.
- [Plex Home users and rating limits](../users-ratings/spec.md): spec written; a user screen at every launch, the Account token only lists users and switches, the server enforces rating limits, the PIN is asked on every switch, no Home keeps today's launch.
- [Feature registry](../feature-registry/spec.md): spec written; pure registry built from one feature list; Movies & TV move onto it with no visible change; photos and music plug in later.

- [Rank the roadmap](issues/07-rank-roadmap.md): `TODO.md` ranks library filters (M), playback info panel (M), photos (M), music (L, after a TV spike), UI changes (S prototype); scope notes in `project/library-filters/`, `project/playback-info/`, `project/photos/`.

## Not yet specified

- UI changes (assets, icons, fonts): the goal is unknown. It can become a prototype ticket once the feature scopes show which screens change.
- Items the architecture and security review adds after it merges.

## Out of scope

- Upstream PRs (Docker PR, bugfix PR): the fork is the main line.
- Architecture and security review: done in another session; it merges first.
- The two `project/bugs/` tickets: fixed outside the roadmap.
- "Explore the Plex API" as its own item: each feature's research ticket covers it.
