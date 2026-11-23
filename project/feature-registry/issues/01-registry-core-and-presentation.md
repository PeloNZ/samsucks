# 01: Registry core and item presentation

Status: resolved
Blocked by: None (can start immediately)

## What to build

A pure feature registry, built from one ordered feature list. The list holds one feature module, Movies & TV, which declares the item types `movie`, `show`, `season`, `episode` and `clip` with their presentation overrides (art, title, subtitle, badge), moved unchanged from the presentation table. The registry answers `features` (in list order) and `type(itemType)`, which returns the declaring feature's entry or `null`. Presentation keeps its defaults, meta line and clear-logo rule and reads type overrides from the registry. Its signature and output do not change. The viewer sees no change.

The registry throws when two features declare the same item type. The message names both feature ids and the type. Building the registry touches no global. Descriptor typedefs cover the parts this ticket uses; later tickets extend them.

Add **Feature module** (avoid: plugin, extension) and **Feature registry** to `GLOSSARY.md`.

Spec: `project/feature-registry/spec.md` (registry shape, Movies & TV feature, Testing Decisions).

## Acceptance criteria

- [ ] Registry tests use plain fake descriptors and no DOM. Each test is written and seen failing first.
- [ ] `type('x')` returns the declaring feature's entry; an undeclared type returns `null`.
- [ ] Two features that declare the same item type throw; the message names both feature ids and the type.
- [ ] `features` keeps the list order.
- [ ] The presentation module reads type overrides from the registry; it has no type table of its own.
- [ ] A feature descriptor imports no screen, router, session or DOM helper.
- [ ] `test/present.test.mjs` passes unchanged.
- [ ] `test/imports.test.mjs` passes (the registry builds at import with no globals).
- [ ] `GLOSSARY.md` has the two new terms.
- [ ] `tsc -p jsconfig.json` has zero errors; `./scripts/dev.sh ./scripts/check.sh` passes.

## Answer

Built `app/js/features/registry.js` (`createRegistry`, `features`, `type()`, clash throw naming both ids), the Movies & TV module `app/js/features/movies-tv.js` and the list `app/js/features/index.js`. `present.js` reads overrides from the registry; shared pure helpers moved to `app/js/util/present-fields.js`. Glossary has Feature module and Feature registry. Commits 2a219c8..e8a4544. `check.sh` passes.
