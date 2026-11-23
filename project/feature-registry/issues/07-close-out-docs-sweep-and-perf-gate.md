# 07: Close-out: CLAUDE.md, done-when sweep and TV perf gate

Status: ready-for-human
Blocked by: 02, 03, 05, 06

## What to build

Confirm the registry costs the viewer nothing and close the spec. Add one bullet to the `CLAUDE.md` Architecture section for the feature list and registry; keep the `nav.js` rule and add that routes name screens by id. Search server, navigation, library and search for any fixed video type list left. Measure scroll performance on the NU7090 against a baseline built from the commit before ticket 01.

This ticket needs a human for the TV run.

Spec: `project/feature-registry/spec.md` (Done when, Perf gate, Further Notes).

## Acceptance criteria

- [ ] `CLAUDE.md` Architecture has the feature list and registry bullet, and says routes name screens by id.
- [ ] A search of server, navigation, library and search finds no fixed video type list (`movie`, `show`, `episode`, `season`, `clip`, `mixed` as a list or a comparison).
- [ ] `tsc -p jsconfig.json` has zero errors.
- [ ] `./scripts/dev.sh ./scripts/check.sh` passes.
- [ ] `__bench` on the NU7090, same build type before and after: home poster row `right` x12 at 250 ms and library grid `down` x15 at 250 ms, 3 runs each, median taken. Record the numbers in the ticket.
- [ ] p95 after does not rise above the baseline median p95, for both runs.

## Comments

Code part done (commit 66e9017): `CLAUDE.md` has the `features/` bullet and says routes name screens by id. The sweep of server, navigation, library and search finds no fixed video type list. Matches left: `hub.type !== 'mixed'` in `server.js` (a Plex protocol value), the search placeholder copy, and `clip` or `show` as CSS or method names. `present.js` `metaLine` took its type checks from the registry (`metaLead`, `metaExtent` hooks). `tsc` and `check.sh` pass.

Type comparisons remain in `detail.js`, `player.js`, `home.js` and `playback/session.js`. They are Movies & TV behaviour inside screens, outside the spec scope. A later spec can move them.

Items for a human on the NU7090 (dev build both times, same build type):

1. Baseline: build and deploy commit `8acb3ff` (`./scripts/deploy.sh --dev`).
2. Run 3 times each and take the median:
   - Home poster row: `tools/tveval.sh '__bench(["right","right","right","right","right","right","right","right","right","right","right","right"], 250)'`
   - Library grid, `down` x15: the same call with 15 `"down"` entries, on a library screen.
3. After: deploy the `feature-registry` tip and repeat step 2.
4. Pass rule: p95 after is not above the baseline median p95, for both runs. Record the numbers here.

Deferred: the TV perf run waits. Status stays `ready-for-human`. Baseline commit `8acb3ff`.
