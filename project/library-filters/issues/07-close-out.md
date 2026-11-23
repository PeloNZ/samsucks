# 07: Close-out: TV perf gate, README and glossary

Status: resolved
Blocked by: 06
Parent: `project/library-filters/spec.md`

## What to build

Confirm that sort, filters and the panel cost the viewer nothing on the TV, and close the spec. This ticket needs a human for the TV run.

- Record `__bench` fps and p95 on the NU7090 for the library grid, before (the commit before ticket 03) and after, with no filter and with one filter on. No p95 regression.
- Check the panel open and close on the TV for dropped frames.
- Add one README line: the filters use the server's own data, so a wrong genre is fixed in Plex; and a server setting can let LAN clients skip rating limits.
- Add a "Library view" entry to `GLOSSARY.md`: the sort and filter state of one library.
- Search the library screen for any fixed video type or sort list left.

## Acceptance criteria

- [ ] The perf numbers are in this file under `## Answer`.
- [ ] No p95 regression, or a ticket for the regression.
- [ ] README and `GLOSSARY.md` updated.
- [ ] No fixed video type or sort list remains in the library screen.

## Answer

The TV `__bench` (fps and p95 on the NU7090) and the TV panel-frame check were not run. The user chose to validate the front end in the local dev env. No perf numbers exist, so "no p95 regression" is unmeasured. Run `__bench` on the TV before release if the grid cost matters.

Done: README line on server data and LAN rating limits; "Library view" entry in `GLOSSARY.md`; search of `library.js` and `library-view.js` found no fixed video type or sort list (sorts come from `entry.sorts` in the registry). `ui-check library` 36 PASS and `ui-check users` all PASS, with 14 library screenshots in `build/ui-check/library/`. Branch `dev-lf-07-close-out`, tip fe7c189.
