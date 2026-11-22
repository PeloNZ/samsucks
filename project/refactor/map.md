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
- [Item presentation: module interface](issues/03-item-presentation-interface.md): one pure `app/js/present.js`, `present(item, kind)` returns art, logo, title, subtitle, meta, badge, progress; per-type `TYPES` entries; fixes the detail season art mismatch; `tile.js` keeps `session.server` until ticket 09; size M.
- [Sign-in and connection: module interface](issues/04-sign-in-connection-interface.md): `connection.js` factory with `signIn`, `chooseServer(token)`, `connectTo`, `reconnect`, `restore`; eight statuses, `failed` and `done` final; `ServerPicker` moves to `ui/`; no emitter (callers react to `done`); size M.
- [Screen data loading: one module or none](issues/05-screen-data-loading.md): skip the module (deletion test; library's counter is an epoch, not latest-wins); detail race fixed with local counters in the bug ticket; home gets no guard; one S cleanup removes the dead `Server.invalidate()` and its two calls.
- [Ambience restore in the screen lifecycle](issues/06-ambience-restore-lifecycle.md): screen contract gains optional `ambience`; `router.js` `reveal()` restores it before `onShow`; 7 call sites removed, player has none; `backdrop.js` interface unchanged; size S, no perf gate.
- [JSDoc types: strictness, first files, `.d.ts` layout](issues/07-jsdoc-types-setup.md): one non-strict `jsconfig.json` over all of `app/js`; `check.sh` fails on any `tsc` error after the slice fixes all 59; `types/` dir plus a sibling vendor `.d.ts`; TypeScript 7.0.2 pinned in the `Dockerfile`; each slice types its own module; merges first; size M.
- [Playback session: module interface and capabilities table](issues/08-playback-session-interface.md): `playback/session.js` `createPlayback(deps, listener)` owns mode choice, open and HLS fallback, seek, track mapping, timeline, next episode; `playback/policy.js` is pure; `platform/capabilities.js` is keyed by Tizen version; `Server` gains `startTranscode` and `sidecarText`; no emitter; size L.
- [Tile pool under Row and Grid: module interface](issues/09-tile-pool-interface.md): pure `ui/pool.js` (`createPool`, `gridMove`) shared by Row and Grid; Grid owns total and index (`reset`, `moveRows`, `row`, `onWarm`); constructor no longer calls `onNeed`; `onFocus(item, index)` everywhere; image seam skipped; five-scenario `__bench` gate; size M.
- [Boot order: which modules get `init()`](issues/10-boot-order-init.md): `initLog`, `initClient`, `initInput` and `isTizen()` replace import-time work, `connection.restore()` loads the session; `boot()` order is log, client, restore, keys, router, input; `test/imports.test.mjs` guards it; merges after sign-in; size S.
- [Order the slices and write `spec.md`](issues/11-order-slices-write-spec.md): `spec.md` holds 8 slices (3 S, 4 M, 1 L) in order types, ambience, sign-in, boot init, item presentation, tile pool, playback session, `invalidate` cleanup; Plex users need only the first three; no pinning slice (tests per slice, `__bench` baseline as pin, bug tests as guards).

## Not yet specified

Nothing. The way to the destination is clear.

## Out of scope

- Feature registry (review A1, candidate 7): ADR 0003 builds it with the second feature.
- `ctx` object and scoped store (review A3, B4): they serve the registry.
- Focus zone helper (review A8): no feature needs it yet.
- DOM API deny-list in `check.sh` (review B3): not needed by a slice.
- Smaller review items (B6): unrelated to the feature gate.
- The two `project/bugs/` tickets: fixed first, outside this map.
- Strict `tsc` mode (613 errors, mostly implicit any): a later effort, after the slices rewrite most of those files. The types slice sets `strict: false` on purpose.
- Shared event emitter (review A4): neither sign-in nor playback needs one (one consumer each). The music slice adds a `subscribe` call if a mini-player needs a second consumer.
- Per-user token storage and per-user `homeCache` for Plex Home switching: the users feature builds them. The sign-in slice only takes the token as a parameter.
