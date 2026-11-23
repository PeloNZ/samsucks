# Library filter fixtures

Invented ids, names and tokens. Shapes come from the offline Plex OpenAPI spec (1.2.3), not from a live server. Files marked "assumed" have a shape the spec does not show; check them live before ticket 02 relies on them.

- `items-filtered.json`: `GET /library/sections/{id}/all?type=1&sort=rating:desc&genre=11&contentRating=PG&unwatched=1`, 2 movies.
- `items-shows-filtered.json`: the same route for a show section (`type=2`).
- `items-empty.json`: the same route with no match. `size` and `totalSize` are 0, no `Metadata` (assumed).
- `genre-list.json`: `GET /library/sections/{id}/genre` (assumed shape: `Directory[]` with `key`, `title`, `fastKey`).
- `content-rating-list.json`: `GET /library/sections/{id}/contentRating` (assumed).
- `collection-list.json`: `GET /library/sections/{id}/collection` (assumed).
- `first-characters.json`: `GET /library/sections/{id}/firstCharacters`, `Directory[]` with `size`, `key`, `title`.
- `sorts.json`: `GET /library/sections/{id}/sorts`.
- `section-filters.json`: the `Filter` list of a section (`/library/sections/{id}?includeDetails=1`), naming each filter and its list route.
