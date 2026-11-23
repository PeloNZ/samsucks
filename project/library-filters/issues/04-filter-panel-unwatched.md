# 04: Filter panel with Unwatched only

Status: resolved
Blocked by: 03
Parent: `project/library-filters/spec.md`

## What to build

Blue opens a filter panel inside the library screen. It follows the pattern of the player's track panel: rows in a column, a focus class, no DOM created while the viewer moves, and animation of `transform` and `opacity` only. Rows: Unwatched only and Clear filters. Up and Down move the row. Enter toggles Unwatched only and acts on Clear filters. Back or blue closes the panel.

The grid reloads once on close, and only if the state changed. The header lists the active filters. The item count matches the filtered grid.

When the first page is empty and a filter is active, the grid area shows "Nothing matches" and the active filters. Enter there on "Clear filters" resets and reloads. An empty library with no filter keeps today's behaviour.

The hint bar adds blue Filters, and hides it for a section that declares no filters. For a TV section, the panel text follows the meaning recorded in ticket 01.

## Acceptance criteria

- [ ] Screen test: blue opens the panel; Enter toggles Unwatched only; Back closes it and one items request follows with the unwatched parameter.
- [ ] Closing the panel with no change makes no request.
- [ ] The header lists the active filter; Clear filters removes it and reloads.
- [ ] The empty state shows "Nothing matches" and the filters; Enter on Clear filters recovers.
- [ ] A response for an old filter state is ignored.
- [ ] The hint bar hides blue for a section with no filters.
- [ ] No DOM node is created while the viewer moves in the panel.
- [ ] `./scripts/dev.sh ./scripts/check.sh` passes.

## Answer

Blue opens a panel in `app/js/screens/library.js` with Unwatched only and Clear filters. Back or blue closes it and the grid reloads once, only if the state changed. The header lists the filter. An empty page with a filter shows "Nothing matches"; Enter on Clear filters recovers. A show section reads "Unwatched episodes left". The blue hint hides for a section with no filters. `server.items` now forwards filter params (it dropped them before). Tests: `test/library.test.mjs` (10 new), `test/server.test.mjs`, `test/registry.test.mjs`; `ui-check library` 21 PASS. Branch `dev-lf-04-filter-panel`, tip d58557b.

Not proven red: stale response, no request on unchanged close, no DOM in the panel (the ticket 03 design already met them). Panel CSS not measured on the TV.
