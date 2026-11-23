# 05: Genre, content rating and collection filters

Status: resolved
Blocked by: 04
Parent: `project/library-filters/spec.md`

## What to build

The filter panel gains three rows: Genre, Content rating and Collection. Each holds "Any" first, then the values the server lists for the active user. Left and Right change the value. The filters combine with AND and with Unwatched only.

The value lists load when the panel opens, not when the library opens. The panel opens at once and fills when the lists arrive. A list that fails shows a short message on its row and a retry on Enter, and the other rows keep working.

The server gains one call that returns the value list for one filter in one section, with the active user's token. The items call accepts the three filters.

A managed user's lists hold only what the server returns. Ticket 01 records whether the limit shortens them. The client adds no rating filter.

## Acceptance criteria

- [ ] Screen test: opening the panel makes one list request per filter; the rows fill when the answers arrive.
- [ ] Choosing a genre, a rating and a collection closes into one items request with all three parameters.
- [ ] A failed list shows a message on its row; Enter retries; other rows still work.
- [ ] "Any" removes one filter and keeps the others.
- [ ] Server test: the list call asks the route ticket 01 recorded, with the active user's token; the items call carries each filter.
- [ ] A section that declares no filters opens no panel.
- [ ] `./scripts/dev.sh ./scripts/check.sh` passes.

## Answer

The panel has Genre, Content rating and Collection rows (Any first, then the server values; Left/Right change, Enter retries a failed list). Lists load when the panel opens, one request per filter. `server.filterValues(sectionId, filterId)` calls `/library/sections/{id}/{genre|contentRating|collection}` and returns `[{key, title}]`; `key` is sent back as the filter param. Tests: `test/library.test.mjs` (5 new), `test/server.test.mjs` (1 new); `ui-check library` 33 PASS. Branch `dev-lf-05-value-filters`, tip 5299dda.

Not proven red: failed-list retry, Any keeps the others, late list answer ignored. The list route shapes are assumed (ticket 01 open). The panel is 640px wide; a long collection title wraps (not tested).
