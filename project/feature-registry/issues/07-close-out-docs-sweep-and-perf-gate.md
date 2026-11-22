# 07: Close-out: CLAUDE.md, done-when sweep and TV perf gate

Status: ready-for-agent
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
