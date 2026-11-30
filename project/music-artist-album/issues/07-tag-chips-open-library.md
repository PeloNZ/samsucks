# 07: Tag chips open the filtered library

Status: ready-for-agent
Blocked by: 06
Spec: `project/music-artist-album/spec.md`
User stories: 39, 52 (route)

## What to build

OK on a style or mood chip opens the library of the same item type with that one `style` or `mood` value filter, through a nav route. An artist chip opens the Artists library; an album chip opens the Albums library. Screens do not import other screens (ADR 0006). The chip's filter is a view that is not saved: the saved Library view for that library does not change.

Ticket 01 answers whether an artist style id filters the Artists library and whether tag ids are shared between item types. If it found a problem, follow 01's edits to this ticket.

## Acceptance criteria

- [ ] OK on an artist style chip opens the Artists library filtered by that style; a mood chip filters by mood.
- [ ] The library shows the filter and the filtered items; the stored saved view for that library is the same before and after.
- [ ] The route is in the nav table and is checked in `test/nav-music.test.mjs`; the artist screen imports no other screen.
- [ ] Back from the filtered library returns to the artist page.
- [ ] Tests drive the screen through `onKey` or `inject`, with Plex faked at `fetch` and the fake DOM. Expected values come from the brief and the fixtures, not from the code.
- [ ] Performance rules hold: animate only `transform` and `opacity`; pooled tiles; exact image sizes; flex with margins, no CSS grid, no `gap`; nothing in the outer 5%; body text at least 28 px.
- [ ] `./scripts/dev.sh ./scripts/check.sh` passes.
