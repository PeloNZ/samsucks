# 08: 401 routing by token

Status: ready-for-agent
Blocked by: 02, 04
Parent: `project/users-ratings/spec.md`

## What to build

Today every 401 signs out and opens Login. Route by the token that failed:

- A 401 from the server for the active user calls `reconnect`.
- A 401 or 403 from plex.tv for the user token opens the user screen. This also covers a user removed from the Plex Home.
- A 401 from plex.tv for the account token calls `signOut` and opens Login.

## Acceptance criteria

- [ ] First write failing tests at the connection seam, one per case above, with the fake `auth`.
- [ ] `verify` in boot uses the new routing. A no-Home account keeps the old behaviour for its single token.
- [ ] `tsc` reports zero errors. `./scripts/dev.sh ./scripts/check.sh` passes.
