# Library views and filters: scope

Type: grilling
Status: resolved
Blocked by: none

## Question

Which library views and filters does the household want (sort, unwatched, genre, collections, kids content)? What is the size (S/M/L), and what must the Plex API support?

## Answer

Size M. Movies and TV sections only; photos and music add their own views later.

Today (`app/js/screens/library.js`): four sorts on the yellow key (A–Z, Recently added, Release date, Rating). A–Z is ascending only; the rest are descending only. There are no filters.

- Sort direction: yellow keeps cycling the field. The green key flips ascending and descending. The header shows the field and direction, for example "Rating ▼".
- Filters: the blue key opens a filter panel. It holds Unwatched only, one genre, one content rating and one collection. All combine (AND). The grid reloads when the panel closes. A "Clear filters" row resets them.
- Collections are a filter choice in the panel, not a separate view.
- Kids content is covered by the content-rating filter and the server's per-user rating limit; there is no separate kids view.
- Sort, direction and filters are stored per library and per user on the device. Sign-out clears them.
- An empty result shows "Nothing matches" with the active filters. Enter on "Clear filters" resets and reloads.
- The hint bar shows yellow Sort, green Direction, blue Filters and CH ▲▼ Jump. Jump by letter works only for A–Z ascending, as today for A–Z.

Plex API (not yet checked on this server): `sort` with `:asc` or `:desc`; `unwatched`, `genre`, `contentRating` and `collection` query parameters on `/library/sections/{id}/all`; the value lists for genre, rating and collection from the section's filter routes. `server.items` gains these options.

The first ticket of the feature is a live Plex check by a human, with a wizard like `scripts/plex-checks-wizard.sh`. It records each route's response shape and answers: does a managed user's rating limit shorten the genre and rating lists? The recorded shapes become the fake Plex for later tickets.

Perf: the grid reload and the panel animate only `transform` and `opacity`. One `__bench` run on the TV before and after.
