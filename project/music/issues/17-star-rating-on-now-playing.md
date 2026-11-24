# 17: Star rating on now-playing

Status: ready-for-agent
Blocked by: 08

## What to build

Now-playing gets a Star button. The user sets the rating of the current track. Ratings are set from now-playing only (Q12).

- The button shows the current rating.
- One star is 2 and five stars is 10. The app sends `PUT /:/rate` with `identifier`, `key` and `rating`.
- The control reuses the rating control of the movie detail screen where it fits (`project/users-ratings`).
- A failed rating restores the old value and shows an error.

Spec: `project/music/spec.md` (Reports to the server, decision Q12).

## Acceptance criteria

- [ ] Tests are written and seen failing first with the fake server: 1 star sends 2, 5 stars send 10; a failed call restores the old rating.
- [ ] The Star button shows the track's current rating on open.
- [ ] Focus does not wrap; the button has an `aria-label`.
- [ ] The `music` ui-check scenario checks: Star sets a rating.
- [ ] Every new web API and CSS feature works in Chromium 56.
- [ ] `tsc -p jsconfig.json` has zero errors; `./scripts/dev.sh ./scripts/check.sh` passes.
