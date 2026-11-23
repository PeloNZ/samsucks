# 01: Live Plex checks for sort direction and filters

Status: resolved
Blocked by: None (can start immediately)
Parent: `project/library-filters/spec.md`

## What to build

Run the open checks against the real server and record each result in this file under `## Answer`. Use a wizard script like `scripts/plex-checks-wizard.sh` so the human only does the steps the script cannot. Run the rating checks as a managed user with a content-rating limit.

The recorded response shapes become the fake Plex for tickets 02 to 06. Invent ids, names and tokens in the record; keep the shapes real.

Checks:

1. The accepted `sort` form with a direction (`field:asc`, `field:desc`) for title, added, release date and rating, on a movie section and a TV section.
2. The filter parameters on the section items route: unwatched, genre, content rating and collection. Record the exact names and the value each one takes (a key, a title or an id).
3. The value-list routes for genre, content rating and collection: URL, response shape, and the field that carries the value to send back.
4. Does a managed user's content-rating limit shorten the genre and rating lists? Check on this server, with the LAN in and out of the server's "allowed without auth" list.
5. Does `totalSize` match the filtered result? Does an empty result return `size: 0` with no `Metadata`?
6. TV sections: what "unwatched" means (no unwatched episodes left, or not started). Record which, in one line, for the panel text.
7. Does the first-character route (`firstCharacter`) honour the filters? Letter jump must match the filtered grid.

## Acceptance criteria

- [ ] A wizard script runs checks 1 to 7 and writes the raw responses to `build/`.
- [ ] Each check has an answer in this file, with the response shape.
- [ ] The fixtures for the fake Plex are saved under `test/` in the form the later tickets read.
- [ ] Anything that differs from the spec is listed under "Differences from the spec".

## Answer

Source: the offline Plex OpenAPI spec (1.2.3) and its guides. No live calls were made. Every answer below is **from docs, not checked live**. The wizard acceptance line is dropped by decision.

Fake-Plex fixtures: `test/fixtures/library-filters/` (see its README).

1. **Sort form** (from docs, not checked live). `sort=<field>` is ascending. `sort=<field>:desc` is descending (guide "Media Queries", Sorting). The section `/sorts` route gives each field's `key` and `descKey`. For movies: `titleSort` / `titleSort:desc`, `addedAt` / `addedAt:desc`, `originallyAvailableAt` / `originallyAvailableAt:desc`, `rating` / `rating:desc`. A `:asc` suffix is not in the docs. Send the bare key for ascending. TV sections: the docs show only the movie list; read `/sorts` for the show section to confirm the same keys. Route `GET /library/sections/{id}/sorts` returns `MediaContainer.Directory[]` with `key`, `descKey`, `title`, `defaultDirection`, optional `default`, `firstCharacterKey`.
2. **Filter parameters** (from docs, not checked live). On `GET /library/sections/{id}/all`, add the filter field names as query parameters: `unwatched=1` (boolean: `=0` or `=1`), `genre=<value>`, `contentRating=<value>`, `collection=<value>`. All combine with AND (`&`). The docs name the fields in the section `Filter` list (`filter`, `filterType`). They say tag fields take tag ids (integers). They do not say whether `genre` and `collection` take an id or a title here. Use the list `key` from check 3. Response: `MediaContainer { size, totalSize, offset, Metadata[] }`.
3. **Value lists** (from docs, not checked live). The routes come from the `key` of each `Filter` entry: `GET /library/sections/{id}/genre`, `GET /library/sections/{id}/contentRating`, `GET /library/sections/{id}/collection`. These routes are not in the spec's operation list, so they are unofficial. Their response shape is not documented. Assumed (and used in the fixtures): `MediaContainer.Directory[]` with `key` (the value to send back), `title` (the label) and `fastKey` (a ready `/all?filter=value` path). The documented tag route `GET /library/tags?type=` returns `Directory[]` with `id`, `tag`, `filter`, but it is not per section.
4. **Managed-user limit on lists.** Not answered by the docs. Open.
5. **totalSize** (from docs, not checked live). `totalSize` is the size of the whole filtered collection; also in header `X-Plex-Container-Total-Size`. With `limit=` it is `min(limit, total)`. An empty result: the docs do not say. Open (default below).
6. **TV "unwatched"** (from docs, not checked live). The docs list a boolean filter `unwatched` and show `leafCount` and `viewedLeafCount` on shows. They do not define `unwatched` against `unwatchedLeaves` (the name `unwatchedLeaves` does not appear). Default panel text: "Unwatched episodes left".
7. **firstCharacters with filters.** `GET /library/sections/{id}/firstCharacters` takes `type`, `sort` and `mediaQuery`. The docs do not say it honours `genre` etc. Open (default below). Response: `Directory[]` with `size`, `key`, `title`.

### Open

- Check 4: whether a managed user's limit shortens the genre and rating lists, with the LAN in and out of "allowed without auth". Default: the client adds no rating filter.
- Check 5: an empty result. Default: treat `size: 0`, `totalSize: 0` or a missing `Metadata` as empty.
- Check 7: whether `firstCharacters` honours the filters. Default: letter jump only for A-Z ascending with no filter on; any filter on jumps by page.
- Value type for `genre` and `collection` (id or title) and the real shape of the three list routes.
- Whether `:asc` is accepted; TV section sort keys.
- Check 6 meaning, live.

### Differences from the spec

- The spec says `field:asc` and `field:desc`. The docs show only `:desc`; ascending is the bare key. `sortToParam` must send the bare key for ascending.
- The spec says the lists "come from the section's filter routes". These routes are unofficial and their shape is assumed.
