# 14: Sign-in and connection

Status: ready-for-agent
Blocked by: 12, 13
Parent: `project/refactor/spec.md` (slice 3)
Design: `project/refactor/issues/04-sign-in-connection-interface.md`

## What to build

One module, `connection.js`, owns PIN sign-in, server pick, connect, reconnect and boot restore. It is the only writer of `session`. Login and Settings render the statuses it reports. The Plex Home user switch builds on the token parameter later.

Read spec section 3 for the interface, the status list and the files. No event emitter: callers react to `done` (login goes home; settings fires `samsucks:restart`). `verify()` keeps the 401, then `signOut`, then login path. `plex/auth.js` stays the fetch adapter. Ticket 15 needs `connection.restore()` and the plain-object `session` from this ticket.

## Acceptance criteria

- [ ] First, write `test/connection.test.mjs` with a fake `auth`, an in-memory `store` and a fake clock. Watch it fail. Cases:
  - [ ] An approved PIN gives `code`, `finding-servers`, `connecting`, `done`.
  - [ ] PIN expiry gives a second `code`.
  - [ ] One server connects without a pick.
  - [ ] Several servers give `pick`.
  - [ ] No servers gives `no-servers`.
  - [ ] A connect error gives `failed`, and `checkPin` is not called again.
  - [ ] `cancel()` stops polling.
  - [ ] plex.tv down gives `plex-unreachable`, then recovery.
  - [ ] `reconnect` keeps the same server id, else the first, else throws.
  - [ ] `restore` fills `session` from the store.
- [ ] `createConnection({ auth, store, timers })` and the `connection` export match spec section 3.
- [ ] `session.js` is a plain `{ token, user, server }` object; `signOut` stays.
- [ ] `ServerPicker` moves to `ui/server-picker.js` as pure UI.
- [ ] `login.js` renders statuses and drops the poll, `finish` and `ServerPicker`.
- [ ] `settings.js` calls `connection.chooseServer` and drops its `login.js` and `plex/auth.js` imports.
- [ ] `app.js` `verify` calls `connection.reconnect`. A 401 still signs out and shows login.
- [ ] Sign-in works end to end in the desktop build (`./scripts/web.sh`), including the server pick in Settings.
- [ ] The login-poll bug test stays green.
- [ ] `tsc -p jsconfig.json` reports zero errors.
- [ ] `./scripts/dev.sh ./scripts/check.sh` passes.
