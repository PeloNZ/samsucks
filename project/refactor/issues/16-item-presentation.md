# 16: Item presentation

Status: ready-for-agent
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
