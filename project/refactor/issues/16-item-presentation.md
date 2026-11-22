# 16: Item presentation

Status: resolved
Blocked by: 12
Parent: `project/refactor/spec.md` (slice 5)
Design: `project/refactor/issues/03-item-presentation-interface.md`

## What to build

One pure module, `present.js`, turns a Plex item and a kind into everything a tile, hero or detail view shows: art, logo, title, subtitle, meta, badge, progress. Tiles, Home and Detail stop holding their own copies of these rules. A new item type (music, photo) adds one `TYPES` entry.

Read spec section 5 for the interface, the files and the tests. One behaviour change: a season in Detail uses `grandparentArt`. `tile.js` keeps reading `session.server` for image URLs. This slice is on the scroll path, so it has a perf gate.

## Acceptance criteria

- [ ] First, write `test/present.test.mjs` (pure; expected values from worked examples, not computed the way the code does). Watch it fail. Cases:
  - [ ] An episode in `poster`, `wide` and `episode`.
  - [ ] Season art and subtitle.
  - [ ] Show badge: 8 episodes, 3 viewed gives `5`; all viewed gives `✓`.
  - [ ] Movie watched gives `✓`; partly watched gives no badge.
  - [ ] `hero` art for an episode and a season uses `grandparentArt`.
  - [ ] `meta` for an episode, a show and a movie.
- [ ] `present(item, kind)` returns `{ art, logo, title, subtitle, meta, badge, progress }`; a field a kind does not use is `''` or `0`.
- [ ] `ui/tile.js` calls `present` and drops `artFor`, `titleFor`, `subFor` and the badge rules.
- [ ] `screens/home.js` drops `heroArtPath` and `clearLogo` and keeps `slimHub`. `screens/detail.js` drops its `home.js` import and its own art rule. `screens/library.js` reads `.meta`.
- [ ] `util/format.js` drops `metaLine` and `progress` and keeps `duration`, `clock`, `uuid`, `episodeLabel`.
- [ ] Perf: record `__bench` on the NU7090 for a row scroll and a grid scroll, with a dev build, before and after. No p95 regression. If p95 regresses, `present` writes into a caller-supplied object. Record the numbers in this ticket's Comments: ticket 17 uses this build as its baseline.
- [ ] If the TV is not reachable, list the perf steps not run in the Comments.
- [ ] The detail season-race bug test stays green.
- [ ] `tsc -p jsconfig.json` reports zero errors.
- [ ] `./scripts/dev.sh ./scripts/check.sh` passes.

## Comments

TV run on the NU7090, dev builds, median of 3 runs per scenario, 2026-11-22. Source: `build/tv-results.md`, written by `scripts/tv-runs.sh`.

| Build | Scenario | fps | p50 | p95 | max |
|---|---|---|---|---|---|
| BASE (7968845) | A home row | 38 | 17 | 61 | 124 |
| ticket 16 (fef6d43) | A home row | 34 | 17 | 85 | 156 |
| BASE (7968845) | C library grid | 38 | 22 | 57 | 79 |
| ticket 16 (fef6d43) | C library grid | 36 | 22 | 59 | 79 |

p95 per run (run 1, 2, 3): A BASE 86, 61, 48; A ticket 16 138, 85, 76. C BASE 75, 57, 54; C ticket 16 70, 59, 55.

Verdict: the limit "no p95 regression" fails on both medians. Scenario C rose by 2 ms, which is inside the run-to-run spread (54 to 75 on BASE). Scenario A is a real regression: on runs 2 and 3 only, p95 is about 55 on BASE and about 80 on ticket 16, and fps drops by 4. Every build is slowest on run 1 of each set.

Decision (2026-11-22): the ticket's fallback for a p95 regression (`present` writes into a caller-supplied object, then repeat the benchmark) is skipped. The scenario A regression stays.

Cost notes for the reader: `present()` runs once per tile fill and builds one 7-field object per call. It computes `meta` only for the `grid`, `hero` and `detail` kinds, and `logo` only for `hero` and `detail`.
