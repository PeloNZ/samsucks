# 13: Go to artist list

Status: resolved
Blocked by: 12
Spec: `project/music-artist-album/spec.md`
User stories: 57–61

## What to build

OK on "Artists ›" opens the Go to artist list: an overlay with the album artist first, then each name in the credit, with no duplicates by the name compare. First try the whole credit as one library artist ("DIO feat Deep Purple"). Else split on " feat ", " feat. ", " ft. ", " featuring ", " with ", " vs ", " & ", ", ", " / " and "; " (case-insensitive). A comma inside a name splits wrongly; accept it. Names not in the library are dimmed, skipped by focus and marked "not in your library". OK on a name opens that artist page; Back closes the list.

Look up the library artist by name with the call that ticket 01 verified (`type=8&title={name}`). `title` matches a substring without case, so the client applies the name compare to the results. Send the name with a leading "The " removed: "The Smashing Pumpkins" finds nothing, because the library name is "Smashing Pumpkins". Fixtures: `test/fixtures/music/artist-album/artist-by-title-*.json`. Add **Go to artist list** to `GLOSSARY.md`.

## Acceptance criteria

- [x] The list shows the album artist first, then the credit names, with no duplicates.
- [x] A credit that is one library artist ("DIO feat Deep Purple") shows as one name.
- [x] A credit split on each separator shows each name; names not in the library are dimmed, marked "not in your library" and skipped by Up and Down.
- [x] OK on a library name opens that artist page; Back closes the list and leaves the album page.
- [x] The lookup applies the name compare to the results, so a substring match is not enough.
- [x] `GLOSSARY.md` has **Go to artist list**.
- [x] Tests drive the screen through `onKey` or `inject`, with Plex faked at `fetch` and the fake DOM. Expected values come from the brief and the fixtures, not from the code.
- [x] Performance rules hold: animate only `transform` and `opacity`; pooled tiles; exact image sizes; flex with margins, no CSS grid, no `gap`; nothing in the outer 5%; body text at least 28 px.
- [x] `./scripts/dev.sh ./scripts/check.sh` passes.

## Answer

Merged from branch `worktree-agent-ad44584519b9c4742` (3a8b4c6). Overlay: `app/js/ui/artist-list.js`; credit split: `app/js/util/credit.js`; lookup: `Server.artistByName` (`type=8&title=`, leading "The " removed, results filtered by the name compare). The list holds at most 8 names (fixed pool); a longer credit is cut. `check.sh` passes after a lint fix and a JSDoc type fix.
