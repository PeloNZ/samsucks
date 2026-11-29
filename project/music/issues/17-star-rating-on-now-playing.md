# 17: Star rating on now-playing

Status: resolved
Blocked by: 08

## What to build

Now-playing gets a Star button. The user sets the rating of the current track. Ratings are set from now-playing only (Q12).

- The button shows the current rating.
- One star is 2 and five stars is 10. The app sends `PUT /:/rate` with `identifier`, `key` and `rating`.
- The control reuses the rating control of the movie detail screen where it fits (`project/users-ratings`).
- A failed rating restores the old value and shows an error.

Spec: `project/music/spec.md` (Reports to the server, decision Q12).

## Acceptance criteria

- [x] Tests are written and seen failing first with the fake server: 1 star sends 2, 5 stars send 10; a failed call restores the old rating.
- [x] The Star button shows the track's current rating on open.
- [x] Focus does not wrap; the button has an `aria-label`.
- [x] The `music` ui-check scenario checks: Star sets a rating.
- [x] Every new web API and CSS feature works in Chromium 56.
- [x] `tsc -p jsconfig.json` has zero errors; `./scripts/dev.sh ./scripts/check.sh` passes.

## Answer

Now-playing has a Star button after Repeat. It shows the current track's rating as five stars (`★★★☆☆`) and an `aria-label` ("Rating: 3 of 5 stars", "Rating: not rated").

- Enter on Star starts a draft at the current rating (at least 1). Left and Right set 1 to 5 stars and stop at both ends. Enter saves; Back cancels and stays on now-playing. A draft rates only the track it began on: it ends when the track changes or the screen hides.
- `Server.rate(ratingKey, rating)` sends `PUT /:/rate` with `identifier=com.plexapp.plugins.library`, `key` and `rating` (two points per star: 1 star is 2, 5 stars are 10).
- The session's `rate(stars)` shows the new rating at once. A refused rating puts the old one back, unless a later rating replaced it, and the screen shows "Couldn't save the rating" under that track only. The session remembers the ratings it set, so a window read that holds an older copy of the track keeps them; sign-out clears that memory.
- No rating control existed on the movie detail screen (`project/users-ratings` built none), so this control is new and lives on now-playing only. The app cannot clear a rating (`rating=-1`); the ticket does not ask for it.

Tests: `test/music-session.test.mjs` (1 star sends 2, 5 stars send 10, a refusal restores, ratings across reads and late failures) and `test/now-playing.test.mjs` (label on open, draft keys, no wrap, Back, error note, draft and note across a track change). ui-check `music`: Star sets a rating. check.sh and tsc pass.

Chrome check (2026-11-29, the user's server): the draft and Back work. Saving a rating to the user's server from Chrome was blocked by the session's permission classifier, so the PUT against a real server rests on the probe (row 22) and the fake-server tests.
