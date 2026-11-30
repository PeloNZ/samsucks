# 10: About this album and right-column focus

Status: ready-for-agent
Blocked by: 09, 06, 07
Spec: `project/music-artist-album/spec.md`
User stories: 50–53; spec "Layout and focus" (focus map, strip reload)

## What to build

Fill the right column with About this album: the review in a box cut with an ellipsis (OK opens the full-text panel from ticket 06), critic rating, label, release date, and style and mood chips (OK opens the Albums library through ticket 07). The block is hidden for an unmatched album (`guid` starts with `local://`). A matched album shows the fields it has; each missing field is left out.

This ticket owns right-column focus: Right from a track row goes to the first item of the column; Up and Down move through the review box and the chips; Left returns to the focused track row. A strip move reloads About for the new album; a late About answer for the old album never shows.

## Acceptance criteria

- [ ] A matched album shows review, rating, label and date; the review is cut with an ellipsis and OK opens the panel; OK or Back closes it.
- [ ] Smashing Pumpkins: an unmatched album among the 10 of 15 (`local://` guid, for example Adore 30246) shows no About this album box. Adore Demos II (30263, matched, one mood, label "[no label]") shows a box with the mood chip and the label as given, and no review or rating.
- [ ] Style and mood chips open the Albums library with that filter.
- [ ] Right from a track row reaches the first item; Up and Down move through review and chips; Left returns to the same track row.
- [ ] A strip move shows the new album's About; a late About answer for the old album never shows.
- [ ] Tests drive the screen through `onKey` or `inject`, with Plex faked at `fetch` and the fake DOM. Expected values come from the brief and the fixtures, not from the code.
- [ ] Performance rules hold: animate only `transform` and `opacity`; pooled tiles; exact image sizes; flex with margins, no CSS grid, no `gap`; nothing in the outer 5%; body text at least 28 px.
- [ ] `./scripts/dev.sh ./scripts/check.sh` passes.
