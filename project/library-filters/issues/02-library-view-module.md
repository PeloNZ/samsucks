# 02: Library-view module

Status: ready-for-agent
Blocked by: 01
Parent: `project/library-filters/spec.md`

## What to build

A pure module that holds the view state for one library and turns it into what the screen and the server need. It touches no DOM, storage or network, and importing it does no work.

It covers: a default state for a section; the Plex query parameters for an items request; the header label (for example "Rating ▼") and the list of active filter labels; flipping the direction; cycling the field, which resets the direction to the field's natural one; setting and clearing a filter; dropping a value the server no longer lists; and the store key for a Home user, server and section.

State has four sorts (A–Z, Recently added, Release date, Rating) and four filters (Unwatched only, genre, content rating, collection). A section type declares which it supports on its registry entry; Movies & TV declare all of them. The module reads the declaration from the registry and holds no list of video types.

Use the sort form and parameter names recorded in ticket 01.

This ticket changes no screen and no request. It is the prefactor for tickets 03 to 06.

## Acceptance criteria

- [ ] Tests, with no DOM and no fakes, give the expected query parameters, header label and store key for each state in the spec's worked examples.
- [ ] Flip, cycle and clear follow the rules in the spec; cycling resets the direction.
- [ ] A section that declares no filters gives no filter parameters.
- [ ] A saved value missing from a given value list is dropped.
- [ ] `test/imports.test.mjs` passes with the new module and the registry change.
- [ ] A registry clash test covers the new sort and filter declarations.
- [ ] `./scripts/dev.sh ./scripts/check.sh` passes.
