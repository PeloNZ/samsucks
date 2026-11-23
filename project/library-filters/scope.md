# Library sort direction and filters: scope

Status: needs-triage
Size: M
Depends on: a live Plex check (first ticket)
Source: `project/roadmap/issues/04-library-view-filter-scope.md`

## Scope

Movies and TV sections only.

- Green flips sort direction. Yellow keeps cycling the field. The header shows both, for example "Rating ▼".
- Blue opens a filter panel: Unwatched only, one genre, one content rating, one collection. All combine (AND). The grid reloads when the panel closes. A "Clear filters" row resets them.
- Sort, direction and filters are stored per library and per user on the device. Sign-out clears them.
- An empty result shows "Nothing matches" with the active filters.
- The hint bar shows yellow Sort, green Direction, blue Filters and CH ▲▼ Jump. Jump by letter works only for A–Z ascending.

## Plex API (not yet checked on this server)

`sort` with `:asc` or `:desc`; `unwatched`, `genre`, `contentRating` and `collection` on `/library/sections/{id}/all`; the value lists from the section's filter routes. `server.items` in `app/js/plex/server.js` gains these options.

## First ticket

A live Plex check by a human with a wizard like `scripts/plex-checks-wizard.sh`. Record each route's response shape. Answer: does a managed user's rating limit shorten the genre and rating lists? The shapes become the fake Plex for later tickets.

## Out of scope

- A separate collections view.
- A separate kids view.
- Photo and music library views.

## Perf

The grid reload and the panel animate only `transform` and `opacity`. One `__bench` run on the TV before and after.
