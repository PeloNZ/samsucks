# Library Rating sort order does not match the ★ on the tiles

Status: ready-for-agent
Category: bug
Source: manual TV test of `dev-library-filters` (dev build 0.1.0, real Plex server)

## Problem
The library Rating sort (`app/js/features/movies-tv.js`, `{ key: 'rating', ... }`) sends `sort=rating:desc`. Plex's `rating` is the critic score. The ★ on the focus line (`app/js/present.js:34`) shows `audienceRating`. The two scores differ, so the grid looks out of order.

## Verified
On Movies, Rating sort, descending. The focus line showed ★ in this order: 9.7, 9.6, 9.5, **7.5**, 9.4, 9.3. The 7.5 title sits between 9.5 and 9.4. Plex accepted the request and returned all 772 items.

## Decision (maintainer)
The sort uses the critic score: keep `sort=rating:desc`. The ★ on the focus line stays the audience score.

## Agent brief
**Required behaviour:**
- The sort key stays `rating` (`app/js/features/movies-tv.js`).
- Change the sort label from "Rating" to "Critic rating" so the header (`Critic rating ▼`) says which score orders the grid and the ★ no longer looks wrong.
- Update any test, `tools/ui-check.mjs` expectation or doc that holds the old label "Rating".

**Acceptance:**
- A failing test first: the sort list has key `rating` with label "Critic rating".
- `./scripts/dev.sh ./scripts/check.sh` and `node tools/ui-check.mjs library` pass.
- On the TV, the header reads `Critic rating ▼` and the request is `sort=rating:desc`.

## Answer
The sort label is "Critic rating"; the key stays `rating` (`sort=rating:desc`). Commits `aedf467` (test) and `7ff8a37` (fix), merged in `9b45ef2`. The spec lines that named "Rating" now say "Critic rating".
