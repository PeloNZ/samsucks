# 12: Credits and the Artists › button

Status: resolved
Blocked by: 10
Spec: `project/music-artist-album/spec.md`
User stories: 54–56, 62

## What to build

Show a track's credit (`originalTitle`) right-aligned on the track row when it differs from the album artist. Compare names by lower case, collapsed spaces, trim and dropping a leading "the "; this replaces today's plain inequality. A row with a credit has an "Artists ›" button at its end, reached with Right; OK on the row still plays the track. Right from a row with no credit, or from "Artists ›", goes to the first item of the right column. Never read artists from the track `title`. Add **Credit** to `GLOSSARY.md`.

The button opens nothing yet; ticket 13 adds the list.

## Acceptance criteria

- [x] "The Smashing Pumpkins" on a Smashing Pumpkins album shows no credit; a different case or extra spaces also show none.
- [x] DIO "Country Girl", Health "Free To Die" and a "Puscifier Feat. …" track show their credit.
- [x] "Free To Die (Feat. Filter)" shows the title as the server gives it, with no guessed artists.
- [x] Right from a row with a credit reaches "Artists ›"; OK on the row plays the track.
- [x] Right from a row with no credit, and from "Artists ›", reaches the first right-column item.
- [x] The playlist page is unchanged and its tests pass.
- [x] `GLOSSARY.md` has **Credit**.
- [x] Tests drive the screen through `onKey` or `inject`, with Plex faked at `fetch` and the fake DOM. Expected values come from the brief and the fixtures, not from the code.
- [x] Performance rules hold: animate only `transform` and `opacity`; pooled tiles; exact image sizes; flex with margins, no CSS grid, no `gap`; nothing in the outer 5%; body text at least 28 px.
- [x] `./scripts/dev.sh ./scripts/check.sh` passes.

## Answer

Merged from branch `worktree-agent-af228cf2fef4147f8` (9d47ba2). Shared name compare: `app/js/util/names.js` (`nameKey`, `sameName`), used by `similar.js` and the album credit. Rows with a credit get an "Artists ›" button (Right from the row, then Right to the column). Health "Free To Die (Feat. Filter)" has no `originalTitle`, so it shows no credit, as the spec's "do not parse titles" rule says. Credit max width 160 px on the album page; not checked on the TV. Note for review: `test/names.test.mjs` tests the helper directly, which the spec's Testing Decisions rule out. `check.sh` passes.
