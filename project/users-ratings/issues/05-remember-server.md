# 05: Remember the server across switches

Status: resolved
Blocked by: 02
Parent: `project/users-ratings/spec.md`

## What to build

The device stores the machine id of the last successful server connection. After a switch, the app connects to that server when the new user's resources include it. If not, it connects to the only server, or shows the Server pick when there are several. The Server pick reuses the existing server list.

## Acceptance criteria

- [x] First write failing tests at the connection seam: a remembered machine id connects with no `pick`; a missing id with one server connects; a missing id with several servers gives `pick`; a successful connection stores the machine id.
- [x] The Server pick on the user screen shows the existing server list component.
- [x] `tsc` reports zero errors. `./scripts/dev.sh ./scripts/check.sh` passes.
