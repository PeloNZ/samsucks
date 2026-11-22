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

## Comments

Perf gate not run. No numbers recorded.

The TV answered (`sdb devices` listed 192.168.0.49:26101, UA55NU7090) and the devserver ran. The ticket-16 worktree has no local env file, so `./scripts/deploy.sh --dev` cannot run there. Tickets 13, 18 and 20 run in parallel and share the one TV, so a deploy from this worktree could replace their build mid-test.

Steps still to run, with nothing else deploying to the TV:

1. Build and install the baseline: `refactor-integration` at 7968845, `./scripts/deploy.sh --dev`.
2. Home row scroll: `tools/tveval.sh '__bench(["right","right","right","right","right","right"], 250)'`. Record fps, p50, p95, max.
3. Library grid scroll: open a library, then `__bench(["down","down","down","down","down","down"], 250)`. Record the same four numbers.
4. Install the `ticket-16` build the same way and repeat steps 2 and 3.
5. If p95 regresses, change `present` to write into a caller-supplied object (`present(item, kind, out)`) and repeat.
6. Record the before and after numbers here. Ticket 17 uses the `ticket-16` build as its baseline.

Cost notes for the reader: `present()` runs once per tile fill. It builds one 7-field object per call and runs `metaLine` only for `grid`, `hero` and `detail` kinds.
