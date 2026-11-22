# Sign-in and connection: module interface

Type: grilling
Status: resolved
Blocked by: none

## Question

What is the interface of the sign-in and connection module (deepening candidate 3, review A3 and A5)? Read `notes/architecture-deepening.md` candidate 3 and the answer on roadmap ticket 01 first.

- The screen starts sign-in and receives the code, status updates, and "connected" or "needs a server pick". What are the exact statuses?
- Which module owns the current connection that `session.js` holds today? Who signals a session change to the screens?
- Move `ServerPicker` out of `login.js` so `settings.js` stops importing it.
- Plex Home user switching (roadmap ticket 01) needs a home. Does this slice leave room for it without building it?
- The fetch adapter and the in-memory store make PIN expiry testable with a fake clock. Which tests prove the interface?
- The open bug "Login poll signs in again after connect fails" is fixed first; the slice keeps its test green.

Record the spec fields in the answer.


## Answer

Decision: one module owns the sign-in flow, restores the saved session at boot and writes the connection. Accepted by the user in round 1 (Q1 to Q6).

### Spec fields

**Files**
- New: `app/js/connection.js`, `app/js/ui/server-picker.js`, `test/connection.test.mjs`.
- Edit: `screens/login.js` (renders statuses; drops the poll, `finish`, and `ServerPicker`), `screens/settings.js` (calls `connection.chooseServer`; drops the `login.js` and `plex/auth.js` imports), `app.js` (`verify` calls `connection.reconnect`), `session.js` (keeps token, user, server, `signOut`; `signIn`, `useServer` and `reconnect` move out or become private to `connection.js`).
- `plex/auth.js` stays the fetch adapter: `createPin`, `checkPin`, `authAppUrl`, `getUser`, `getServers`, `connect`.
- `GLOSSARY.md`: Connection, Sign-in code, Server pick (added).

**JSDoc interface**
```js
/**
 * @typedef {{kind:'code', code:string, qrUrl:string}
 *   | {kind:'plex-unreachable'}
 *   | {kind:'finding-servers'}
 *   | {kind:'pick', servers:object[]}
 *   | {kind:'connecting', name:string}
 *   | {kind:'no-servers'}
 *   | {kind:'failed', message:string}
 *   | {kind:'done'}} Status
 */
/** @typedef {(s: Status) => void} OnStatus */
/** @typedef {{cancel(): void}} Flow */

/** @param {{auth, store, timers}} deps  auth = plex/auth.js shape; timers = {now, setTimeout, clearTimeout} */
export function createConnection(deps) {
  return {
    /** PIN flow, then chooseServer. Re-sends 'code' when the PIN expires. @returns {Flow} */
    signIn(onStatus) {},
    /** Server list, then auto-connect (one), 'pick' (several) or 'no-servers' (none). Token is a parameter. @returns {Flow} */
    chooseServer(token, onStatus) {},
    /** Connect to one resource, write the server to session. @returns {Flow} */
    connectTo(token, resource, onStatus) {},
    /** Re-resolve the saved server URI from plex.tv: same server id, else the first; throws when none. @returns {Promise<Server>} */
    reconnect() {},
    /** Boot: read token, user and server from the store into session. Needs no network. */
    restore() {},
  };
}
export const connection = createConnection(/* real deps */);
```
- Invariants: `'failed'` and `'done'` are final; after either, no polling or sign-in runs. `cancel()` stops all timers. Only `connection.js` writes `session`.
- `ServerPicker({ servers, onPick(resource), status })`: pure UI in `ui/`. It no longer calls `connect` or `useServer`. Login and settings both call `connection.connectTo` from `onPick`.
- Change signal: no emitter. The caller reacts to `'done'`: login calls `goHome`; settings dispatches `samsucks:restart`. `verify()` keeps its rule: 401 gives `signOut`, then login.
- Plex Home room: `chooseServer(token, ...)` takes the token as a parameter. A later user switch is plex.tv switch, then `chooseServer(newToken)`. No user list, PIN pad, per-user store or per-user `homeCache` is built here.

**Tests** (`test/connection.test.mjs`; fake `auth`, in-memory `store`, fake clock; public calls only)
- Approved PIN: `code`, `finding-servers`, `connecting`, `done`.
- PIN expiry: a second `code` status.
- One server connects without a pick; several give `pick`; none gives `no-servers`.
- Connect error: `failed`, and `checkPin` is not called again (the open bug "Login poll signs in again after connect fails" is fixed first; its test stays green).
- `cancel()` stops polling.
- plex.tv down: `plex-unreachable`, then recovery.
- `reconnect`: keeps the same server id, else the first, else throws.

**Perf check**: none. Not on the scroll path.

**Size**: M.

**Unblocks**: Plex Home user switching (roadmap users and ratings), and a tested 401 path.

**Fog cleared**: how the sign-in module holds a per-user token: it does not. It takes a token parameter. Per-user token storage belongs to the users feature.
