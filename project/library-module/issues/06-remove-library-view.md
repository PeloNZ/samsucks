# 06: Remove `library-view.js`, rename the screen test, add the glossary entry

Status: ready-for-agent
Blocked by: 05
Parent: `project/library-module/spec.md` (decisions 8, 10)

## What to build

- Find every import of `library-view.js` (`screens/library.js`, `session.js`, tests). Point each at `app/js/library.js`. `session.signOut` imports `VIEW_KEY_PREFIX` from `library.js`. Delete `app/js/library-view.js` and `test/library-view.test.mjs`.
- Rename the screen test to `test/library-screen.test.mjs`. It keeps DOM rules only: hint text, count noun, empty state, panel row text, no new DOM node on reload or panel moves, key mapping.
- Check that every case of `library-view.test.mjs` has an equal case in `test/library.test.mjs` before deleting it.
- Add this entry under Lists in `GLOSSARY.md`:

  > **Library**:
  > One Plex library section the user browses as a grid. It holds a Library view, the loaded pages, the letter index and, while the filter panel is open, a draft of the filters.
  > _Avoid_: section (the Plex API name), library screen (the UI)

- `screens/library.js` is now draw and key mapping only. Check that it holds no paging, letter, saving or draft logic.
- If `session.js` no longer needs the registry through `library-view`, check that the import cycle `session` → `library-view` → `features/index` is gone.

## Acceptance criteria

- [ ] No file imports `library-view.js`; `test/imports.test.mjs` passes (importing a module does no work).
- [ ] `test/library.test.mjs` runs with no `document`, `localStorage` or dynamic `import()`.
- [ ] The sign-out test (every saved library entry removed, unrelated keys kept) passes.
- [ ] `tsc -p jsconfig.json` reports zero errors.
- [ ] `./scripts/dev.sh ./scripts/check.sh` passes.
- [ ] `node tools/ui-check.mjs library` passes.
- [ ] A human runs `tools/tveval.sh '__bench(["down","down","right","right"], 250)'` on the library grid and compares with the baseline from ticket 02. Grid scroll is not slower.
