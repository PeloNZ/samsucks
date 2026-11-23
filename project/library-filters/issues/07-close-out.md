# 07: Close-out: TV perf gate, README and glossary

Status: ready-for-human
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
