# 06: Feature remote keys and global key handler

Status: resolved
Blocked by: 01

## What to build

A feature may declare extra remote keys (Tizen key name, key code, action) and a global key handler. The registry answers `keys` (all features' keys, in list order) and `onKey(action)`, which calls the feature handlers in list order; the first that returns true wins, and none true returns false. At boot, the registry keys go to key registration and the key map. The router's global key handler (the unused second argument of `router.init`) calls `registry.onKey` when the top screen does not handle a key.

Movies & TV declares no keys and no handler, so the viewer sees no change. Fake descriptors test this ticket, because photos or music will be its first real consumer.

Spec: `project/feature-registry/spec.md` (Keys, Registry tests, user stories 24 and 25).

## Acceptance criteria

- [ ] Tests are written and seen failing first, with fake descriptors and no DOM.
- [ ] `keys` holds both fake features' keys in list order.
- [ ] `onKey`: the first handler that returns true stops the chain.
- [ ] `onKey` returns false when no handler returns true, and when no feature has a handler.
- [ ] Boot passes the registry keys to key registration and the key map.
- [ ] The router global key handler calls `registry.onKey`; a key the top screen handles never reaches it.
- [ ] With Movies & TV alone, key behaviour is unchanged.
- [ ] `tsc -p jsconfig.json` has zero errors; `./scripts/dev.sh ./scripts/check.sh` passes.

## Answer

Features may declare `keys` (`{ name, code, action }`) and `onKey`. `registry.keys` keeps list order; `registry.onKey(action)` runs handlers in list order, first true wins, else false. `registerKeys(extra)` in `platform/tizen.js` maps and registers the extra keys; `boot()` calls `registerKeys(registry.keys)` and `router.init(el, registry.onKey)`. Commits cbe71ef..8672608. `check.sh` passes.

Note: the router test passed on first run (the router already supported a global handler), so it pins the rule that the top screen wins. The `boot()` wiring has no unit test (needs a DOM).
