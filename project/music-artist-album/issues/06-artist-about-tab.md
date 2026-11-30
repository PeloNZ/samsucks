# 06: About tab and full-text panel

Status: resolved
Blocked by: 03
Spec: `project/music-artist-album/spec.md`
User stories: 35–38, 40, 41 (no bio)

## What to build

Add the About tab. The bio shows in one box, cut with an ellipsis to fit the screen. OK opens a full-text overlay panel; while it is open it takes all keys: Up and Down scroll, OK and Back close. The artist's styles and moods show as chips (OK does nothing yet; ticket 07 adds the route). The tab is hidden when there is no bio and no styles or moods.

Build the panel so ticket 10 reuses it for the album review.

## Acceptance criteria

- [x] The bio box ends with an ellipsis and fits the screen; Smashing Pumpkins' 13 000-character bio opens in full in the panel.
- [x] Up and Down scroll the panel; OK closes it; Back closes it and does not leave the screen.
- [x] While the panel is open no other key reaches the screen.
- [x] Styles and moods show as chips.
- [x] AGONICA shows no About tab; Chelsea Wolfe shows About if it has a bio or tags.
- [x] The panel scrolls with `transform` only.
- [x] Tests drive the screen through `onKey` or `inject`, with Plex faked at `fetch` and the fake DOM. Expected values come from the brief and the fixtures, not from the code.
- [x] Performance rules hold: animate only `transform` and `opacity`; pooled tiles; exact image sizes; flex with margins, no CSS grid, no `gap`; nothing in the outer 5%; body text at least 28 px.
- [x] `./scripts/dev.sh ./scripts/check.sh` passes.

## Answer

Merged from branch `worktree-agent-a4442b86caee16dee` (41c185a). Panel: `app/js/ui/text-panel.js` (reused by ticket 10; scrolls with `translateY`). About view: `app/js/ui/about.js` (renamed in the code review fixes; the album page uses it too) (bio cut at 400 characters with an ellipsis, chip rows). Ticket 05 changed the order: About shows as soon as the detail lands, and the album tabs are inserted before Similar and About when typing completes. Not tested: no bio with tags (no fixture has it).
