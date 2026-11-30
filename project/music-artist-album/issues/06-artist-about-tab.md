# 06: About tab and full-text panel

Status: ready-for-agent
Blocked by: 03
Spec: `project/music-artist-album/spec.md`
User stories: 35–38, 40, 41 (no bio)

## What to build

Add the About tab. The bio shows in one box, cut with an ellipsis to fit the screen. OK opens a full-text overlay panel; while it is open it takes all keys: Up and Down scroll, OK and Back close. The artist's styles and moods show as chips (OK does nothing yet; ticket 07 adds the route). The tab is hidden when there is no bio and no styles or moods.

Build the panel so ticket 10 reuses it for the album review.

## Acceptance criteria

- [ ] The bio box ends with an ellipsis and fits the screen; Smashing Pumpkins' 13 000-character bio opens in full in the panel.
- [ ] Up and Down scroll the panel; OK closes it; Back closes it and does not leave the screen.
- [ ] While the panel is open no other key reaches the screen.
- [ ] Styles and moods show as chips.
- [ ] AGONICA shows no About tab; Chelsea Wolfe shows About if it has a bio or tags.
- [ ] The panel scrolls with `transform` only.
- [ ] Tests drive the screen through `onKey` or `inject`, with Plex faked at `fetch` and the fake DOM. Expected values come from the brief and the fixtures, not from the code.
- [ ] Performance rules hold: animate only `transform` and `opacity`; pooled tiles; exact image sizes; flex with margins, no CSS grid, no `gap`; nothing in the outer 5%; body text at least 28 px.
- [ ] `./scripts/dev.sh ./scripts/check.sh` passes.
