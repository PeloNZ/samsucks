# 08: 401 routing by token

Status: resolved
Blocked by: 02, 04
Parent: `project/users-ratings/spec.md`

## What to build

Today every 401 signs out and opens Login. Route by the token that failed:

- A 401 from the server for the active user calls `reconnect`.
- A 401 or 403 from plex.tv for the user token opens the user screen. This also covers a user removed from the Plex Home.
- A 401 from plex.tv for the account token calls `signOut` and opens Login.

## Acceptance criteria

- [x] First write failing tests at the connection seam, one per case above, with the fake `auth`.
- [x] `verify` in boot uses the new routing. A no-Home account keeps the old behaviour for its single token.
- [x] `tsc` reports zero errors. `./scripts/dev.sh ./scripts/check.sh` passes.

## Notes

- `connection.js` tags a failed plex.tv call with `route` (`login` or `users`) by the token it carried; `launch.js` and the user screen act on it. A server 401 in `verify` calls `reconnect`.
- A 401 on the switch route stays a wrong PIN (no route). A 429 gets no route.
