# Refactor map

Label: `wayfinder:map`

## Destination

`project/refactor/spec.md`: every in-scope refactor slice in merge order. Each slice lists its files, JSDoc interface, tests, perf check, size S/M/L and the feature it unblocks. The spec is ready to split into implementation tickets. This map changes no code.

## Notes

- Plan, do not do. All feature work (music, photos, Plex users, rating limits, library filters) waits for the slices in this spec.
- Read `GLOSSARY.md`, ADRs 0002, 0003 and 0004, `notes/architecture-review.md`, `notes/architecture-deepening.md`, and the answers on roadmap tickets 01 and 02.
- Grilling tickets also use the grilling, domain-modeling and codebase-design skills.
- Each design ticket's answer records the spec fields for its slice (files, JSDoc interface, tests, perf check, size, unblocks). Ticket 11 then only orders and assembles.
- Tests go through the public interface. Mock only Plex, the clock and the player backend.
- Perf gate: a slice on the scroll path records `__bench` fps and p95 on the dev TV before and after. No p95 regression.
- The two `project/bugs/` tickets are fixed first, test-first, outside this map. Their tests become guards the slices keep green.

## Decisions so far

<!-- one line per resolved ticket: [title](issues/NN-slug.md): gist -->

- [Measure `tsc --checkJs` errors on current code](issues/01-measure-checkjs-errors.md): non-strict is 59 errors without vendor (TS 7.0.2 and 5.9.3 agree); strict is 613, mostly implicit any in screens; a globals `.d.ts` clears 31+; TS 7 makes `strict` default.
- [Tizen 4 direct-play codec support](issues/02-tizen4-direct-play-codecs.md): key the capabilities table by Tizen version; `DIRECT` wrongly allows AV1 on 2018 and 2019; DTS fails on every year; audio-only and `<video>` support is untested on the NU7090.

## Not yet specified

- Shared event emitter (A4): decide once the sign-in and playback designs show whether both need "session changed" or "playback started" events.
- How the sign-in module holds a per-user token for Plex Home switching (roadmap ticket 01): depends on the sign-in design.
- Which existing behaviours need tests pinned before each slice starts: depends on each design.

## Out of scope

- Feature registry (review A1, candidate 7): ADR 0003 builds it with the second feature.
- `ctx` object and scoped store (review A3, B4): they serve the registry.
- Focus zone helper (review A8): no feature needs it yet.
- DOM API deny-list in `check.sh` (review B3): not needed by a slice.
- Smaller review items (B6): unrelated to the feature gate.
- The two `project/bugs/` tickets: fixed first, outside this map.
