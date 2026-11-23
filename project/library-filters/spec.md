# Library sort direction and filters

Status: resolved
Size: M
Depends on: nothing in the code. The Plex filter routes are unchecked on this server, so ticket 01 (a live Plex check) comes first.
Source: `project/library-filters/scope.md`

## Problem Statement

A library shows every title in one grid. The viewer can cycle four sorts, but each sort has one fixed direction: A–Z only runs ascending, and the other three only run descending. A parent cannot see the oldest titles first or the lowest rated first.

There is no way to narrow the grid. A child cannot see only the films they have not watched. A parent cannot show only one genre, one content rating or one collection (for example "Disney"). The viewer scrolls a long grid to find a title, and the choice is lost when the viewer leaves the library.

## Solution

The library header shows the sort field and its direction, for example "Critic rating ▼". Yellow cycles the field, as today. Green flips the direction.

Blue opens a filter panel with four choices: Unwatched only, one genre, one content rating and one collection. The choices combine: the grid shows only items that match all of them. The grid reloads when the viewer closes the panel. A "Clear filters" row resets the choices.

The library remembers the sort field, direction and filters for each Home user, server and section on the TV. A child's choices never change a parent's. Sign-out forgets them.

When no item matches, the grid area shows "Nothing matches" and the active filters. Enter on "Clear filters" resets them and reloads.

The Plex Media Server still enforces a managed user's content-rating limit. The filter lists show what the server returns for that user.

## User Stories

1. As a parent, I want to flip the sort direction, so that I can see the oldest or the lowest rated titles first.
2. As a viewer, I want the header to show the sort field and its direction, so that I know how the grid is ordered.
3. As a viewer, I want yellow to keep cycling the sort field, so that my habit still works.
4. As a viewer, I want green to flip ascending and descending, so that I can reverse the order with one key.
5. As a viewer, I want a hint bar that names the yellow, green and blue keys, so that I find the new keys without a manual.
6. As a child, I want to show only titles I have not watched, so that I pick something new.
7. As a parent, I want to show only one genre, so that I can find a comedy for the evening.
8. As a parent, I want to show only one content rating, so that I can find a film that suits the children in the room.
9. As a parent, I want to show only one collection, so that I can open "Disney" in one step.
10. As a viewer, I want the filters to combine, so that I can ask for unwatched comedies rated PG.
11. As a viewer, I want blue to open the filter panel, so that I reach the filters without leaving the grid.
12. As a viewer, I want the panel to list my choices with the current one marked, so that I see what is active.
13. As a viewer, I want Up and Down to move through the panel rows and Left and Right to change a value, so that I use only the arrow keys.
14. As a viewer, I want Enter to toggle Unwatched only, so that a yes-or-no choice takes one press.
15. As a viewer, I want "Any" as the first value of genre, rating and collection, so that I can remove one filter without clearing all.
16. As a viewer, I want Back or blue to close the panel, so that I return to the grid in one press.
17. As a viewer, I want the grid to reload once, when I close the panel, so that the TV does not reload on every change.
18. As a viewer, I want a "Clear filters" row, so that I can reset every filter in one step.
19. As a viewer, I want the header to list the active filters, so that I know why the count is lower.
20. As a viewer, I want the item count to match the filtered grid, so that I see how many titles match.
21. As a viewer, I want "Nothing matches" and the active filters when the grid is empty, so that I know the grid is empty on purpose.
22. As a viewer, I want Enter on "Clear filters" in the empty state to reset and reload, so that I recover without opening the panel.
23. As a viewer, I want the focus to return to the first item after a reload, so that I do not land in the middle of a different grid.
24. As a parent, I want each Home user to keep their own sort and filters, so that a child's choice does not change mine.
25. As a viewer, I want my choices kept for each library, so that Movies and TV Shows remember different filters.
26. As a viewer, I want my choices kept when I leave and return to the library, so that I do not set them again.
27. As a viewer, I want my choices kept after I restart the app, so that the TV opens the library as I left it.
28. As a parent, I want sign-out to forget every saved choice, so that the next owner of the TV sees nothing of mine.
29. As a viewer, I want a saved choice that no longer exists (a removed genre or collection) to be dropped, so that the grid is not empty for a reason I cannot see.
30. As a parent with a managed user, I want the genre and rating lists to hold only what the server lets that user see, so that the lists do not reveal hidden titles.
31. As a viewer, I want the filter lists to load when I open the panel, so that a slow server does not delay the library.
32. As a viewer, I want a message when a filter list fails to load, so that I know to try again.
33. As a viewer, I want the panel to open at once and fill when the lists arrive, so that the key press feels instant.
34. As a viewer, I want CH ▲▼ to jump by letter only for A–Z ascending, so that the jump matches the grid.
35. As a viewer, I want CH ▲▼ to jump by page for every other order, so that the key still works.
36. As a viewer, I want the grid to keep working with the filters on a 2018 TV, so that scrolling stays smooth.
37. As a viewer, I want the panel to open and close without a repaint of the grid, so that the TV does not stutter.
38. As a developer, I want each section type to declare the sorts and filters it supports, so that photos and music add their own without a change to the library screen.
39. As a developer, I want Movies & TV to declare four sorts and four filters, so that nothing about video is written in the library screen.
40. As a developer, I want the view state turned into Plex query parameters by a pure function, so that I test every combination without a screen.
41. As a developer, I want the saved-choice key built in one place, so that sign-out clears every entry.
42. As a developer, I want a fake Plex built from responses recorded on the real server, so that the tests match what Plex sends.
43. As a developer, I want a stale page response from an old filter ignored, so that the grid never mixes two filter states.
44. As a household helper, I want the README to say that the filters use the server's own data, so that a wrong genre is fixed in Plex.

## Implementation Decisions

**Library view module (the one new module).** A pure module holds the view state for one library: sort field, direction, and the four filters. It exposes these functions and no more:

- a default state for a section;
- a function from state to the Plex query parameters for an items request;
- a function from state to the header label (for example "Critic rating ▼") and the list of active filter labels;
- a function that flips the direction, one that cycles the field and one that sets or clears a filter;
- a function that drops a saved value the server no longer lists;
- the store key for a Home user, server and section.

It touches no DOM, no storage and no network. The library screen calls it and owns the I/O.

**Sort fields and direction.** The four fields stay: A–Z, Recently added, Release date and Critic rating. Each field has a natural first direction (A–Z ascending, the others descending). Cycling the field resets the direction to its natural one. Green then flips it. The Plex `sort` parameter carries the direction as `field:asc` or `field:desc`. Plex's exact accepted form is confirmed in ticket 01.

**Letter jump.** The jump by letter runs only for A–Z ascending, because the first-character list is in that order. Every other state jumps by page.

**Filters.** Four filters, all optional, all combined with AND: Unwatched only (a yes-or-no choice), genre, content rating and collection (each one value or "Any"). Plex query parameters and the value lists come from ticket 01. The value lists load when the panel opens, not when the library opens.

**Filter panel.** Blue opens it and Back or blue closes it. It follows the router's screen contract for an overlay inside the library screen, like the player's track panel: rows in a column, a focus class, no new DOM while the viewer moves. Rows: Unwatched only, Genre, Content rating, Collection, Clear filters. Up and Down change the row; Left and Right change a value; Enter toggles Unwatched only and acts on Clear filters. The panel animates only `transform` and `opacity`.

**Reload.** Closing the panel with a changed state reloads the grid once. The existing generation counter makes a page that arrives for an old state a no-op. The focus returns to the first item. The count and header update when the first page arrives.

**Empty state.** When the first page returns no items and a filter is active, the grid area shows "Nothing matches" and the active filters. Enter on a "Clear filters" row resets and reloads. An empty library with no filter keeps today's behaviour.

**Saved choices.** The state saves per Home user, server and section, in the same style as the Home cache: one entry for each combination, read only for the active user. A switch of user reads that user's entry. Sign-out removes every entry through one prefix clear. A saved value that the server no longer lists is dropped on load.

**Feature registry.** A section entry declares its sorts and filters. The library screen reads them from the registry and holds no list of video types. A section with no filters shows no blue key. Movies & TV declare the four sorts and four filters. Photos and music declare their own in later work.

**Server.** The items call accepts the sort with a direction and the four filters. A new call returns the value list for one filter in one section. Both use the active user's token, like every other request.

**Hint bar.** The hint shows yellow Sort, green Direction, blue Filters and CH ▲▼ Jump. It hides the keys a section does not support.

**Rating limits.** The client adds no rating filter. The server's limit narrows the lists. Ticket 01 records whether it does, on this server, for a managed user.

**Performance.** The reload reuses the tile pool, with no new tiles. Keep p95 frame time level on the NU7090: record `__bench` before and after on the library grid, with one filter on and off.

## Testing Decisions

A good test drives the public interface and checks what the viewer sees or what Plex receives. It does not read private state. A refactor that keeps the behaviour must not break it. Take expected values from this spec and from recorded Plex responses, not from running the code.

Three seams:

1. **The library view module.** Pure tests: each state gives the expected query parameters, header label and store key; flipping and cycling follow the rules; a stale saved value is dropped; a section with no filters gives no filter parameters.
2. **The library screen**, driven through `onKey`, with a fake Plex at the network boundary and in-memory storage. Checks: green flips the direction and the request carries it; blue opens the panel, a change and Back reload the grid once; an old response is ignored; the empty state shows the message and Clear filters resets; a second user reads their own saved state; sign-out clears the saved state; the hint hides unsupported keys.
3. **The server**, through the existing server tests: the items request carries sort, direction and each filter; the value-list call asks the right route with the active user's token.

Mock only Plex, the clock and storage. Do not mock the view module.

Prior art: the user screen tests (a screen driven through `onKey` with fake DOM and a fake collaborator), the server tests (request checks), the Home cache tests (per-user keys) and the tile pool tests (no DOM created while moving). Importing the new module must stay free of side effects; `test/imports.test.mjs` covers it.

Ticket 01 supplies the fake Plex responses. Do not write them by hand.

## Out of Scope

- A separate collections view with collection tiles.
- A separate kids view.
- Several genres, ratings or collections at once.
- Filters for years, actors, directors, resolution or studios.
- Photo and music library views.
- A Settings toggle for the default sort.
- Search inside a library.

## Further Notes

- Ticket 01 is a live Plex check by a human. It records: the accepted `sort` form with a direction, the four filter parameters on the section items route, the three value-list routes and their response shapes, and whether a managed user's limit shortens the genre and rating lists. A forum report says a server setting can let LAN clients skip rating limits, so run the managed-user check on this server.
- TV sections: the filters apply to shows. Check whether "Unwatched only" means "no unwatched episodes left" or "not started", and say which in the panel text.
- Glossary: this spec uses Item, Feature registry, Home user, Tile pool and Presentation as defined in `GLOSSARY.md`. A new term, "library view" (the sort and filter state of one library), may be worth a glossary entry when the module lands.
- Roadmap: ranked first in `TODO.md`. Size M.
