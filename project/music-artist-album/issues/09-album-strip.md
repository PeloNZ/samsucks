# 09: Album strip

Status: ready-for-agent
Blocked by: 08
Spec: `project/music-artist-album/spec.md`
User stories: 45–47; spec "Layout and focus" (last album wins)

## What to build

Add a strip of the artist's albums at the top of the album page, oldest first, with every copy of a duplicate album. Up from Play and Shuffle goes to the strip; Up from the strip returns false (chip). Left and Right on the strip change the album at once. A strip move replaces the album in place: it reloads the tracks for the new album with no new screen on the stack. With fast presses the last album wins: answers for an album no longer shown are dropped.

Tickets 10 and 11 extend the reload to About and Similar albums. Add **Album strip** to `GLOSSARY.md`.

## Acceptance criteria

- [ ] The strip shows the artist's albums oldest first; two copies of one album both show and both can be reached.
- [ ] Left and Right on the strip change the album and its tracks; no screen is added to the stack.
- [ ] Up from Play and Shuffle reaches the strip; Up from the strip returns false.
- [ ] Three fast Right presses show only the last album's tracks; a late track answer for an earlier album never shows.
- [ ] The strip scrolls with `transform` and uses the pool.
- [ ] `GLOSSARY.md` has **Album strip**.
- [ ] Tests drive the screen through `onKey` or `inject`, with Plex faked at `fetch` and the fake DOM. Expected values come from the brief and the fixtures, not from the code.
- [ ] Performance rules hold: animate only `transform` and `opacity`; pooled tiles; exact image sizes; flex with margins, no CSS grid, no `gap`; nothing in the outer 5%; body text at least 28 px.
- [ ] `./scripts/dev.sh ./scripts/check.sh` passes.
