# 09: Album strip

Status: resolved
Blocked by: 08
Spec: `project/music-artist-album/spec.md`
User stories: 45–47; spec "Layout and focus" (last album wins)

## What to build

Add a strip of the artist's albums at the top of the album page, oldest first, with every copy of a duplicate album. Up from Play and Shuffle goes to the strip; Up from the strip returns false (chip). Left and Right on the strip change the album at once. A strip move replaces the album in place: it reloads the tracks for the new album with no new screen on the stack. With fast presses the last album wins: answers for an album no longer shown are dropped.

Tickets 10 and 11 extend the reload to About and Similar albums. Add **Album strip** to `GLOSSARY.md`.

## Acceptance criteria

- [x] The strip shows the artist's albums oldest first; two copies of one album both show and both can be reached.
- [x] Left and Right on the strip change the album and its tracks; no screen is added to the stack.
- [x] Up from Play and Shuffle reaches the strip; Up from the strip returns false.
- [x] Three fast Right presses show only the last album's tracks; a late track answer for an earlier album never shows.
- [x] The strip scrolls with `transform` and uses the pool.
- [x] `GLOSSARY.md` has **Album strip**.
- [x] Tests drive the screen through `onKey` or `inject`, with Plex faked at `fetch` and the fake DOM. Expected values come from the brief and the fixtures, not from the code.
- [x] Performance rules hold: animate only `transform` and `opacity`; pooled tiles; exact image sizes; flex with margins, no CSS grid, no `gap`; nothing in the outer 5%; body text at least 28 px.
- [x] `./scripts/dev.sh ./scripts/check.sh` passes.

## Answer

Merged from branch `worktree-agent-a9d438b3fb60fe4c7` (b4bfd7a). The strip loads the artist's albums with `/library/metadata/{artist}/children` (`server.children(album.parentRatingKey)`), because library album items carry no section id for `all?type=9&artist.id=`. A `generation` counter drops answers for an album that is no longer shown. Covers are 96×96, pooled, moved with `translateX`. The strip lives in `ui/album-strip.js` (code review fixes). `check.sh` passes.
