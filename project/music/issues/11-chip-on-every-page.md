# 11: Chip on every page

Status: ready-for-agent
Blocked by: 08

## What to build

A chip at the top right of every page shows what plays. Enter on it opens now-playing. The user leaves now-playing with Back, browses on, and always sees and reaches the chip.

- The chip shows on the main Home, the Music tab, and the album, artist and playlist pages (and any parent page of now-playing).
- It shows "♪ title · artist", or ❚❚ when paused. It hides when nothing plays and no queue is stored.
- It takes focus on every page. Enter opens now-playing.
- The chip is one component in one place, not one copy per screen.
- The chip text is at least 28 px and stays inside a 5% margin.

Spec: `project/music/spec.md` (Chip, decisions Q8). Prototype screenshots: `project/music/img/prototype-a-chip.png`, `prototype-a-artist-chip.png`, `prototype-a-main-home-chip.png`.

## Acceptance criteria

- [ ] Tests are written and seen failing first for the chip state: playing, paused, nothing playing.
- [ ] The chip shows on the main Home and on the Music tab.
- [ ] The chip takes focus on each page and Enter opens now-playing.
- [ ] Back from now-playing returns to the page it came from.
- [ ] The chip hides when nothing plays.
- [ ] The `music` ui-check scenario checks: Back with the chip, chip on Home, chip opens now-playing.
- [ ] Only `transform` and `opacity` animate.
- [ ] Every new web API and CSS feature works in Chromium 56.
- [ ] `tsc -p jsconfig.json` has zero errors; `./scripts/dev.sh ./scripts/check.sh` passes.
