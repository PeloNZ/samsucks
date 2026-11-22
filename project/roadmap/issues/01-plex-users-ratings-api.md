# Plex users and rating limits: what the API needs

Type: research
Status: resolved
Blocked by: none

## Question

What do Plex Home users, managed users, PINs and content-rating limits need from plex.tv and the Plex Media Server (PMS) API?

- How does a client list Home users and switch to one (including PIN entry)?
- Does PMS enforce a content-rating limit for a managed user's token, or must the client filter?
- Which tokens does the client store per user, and where does each go in requests?

The answer sets the size of the users + ratings item.

## Answer

Findings: branch `research/plex-users-ratings`, file `research/plex-users-ratings.md` (local, not pushed).

- List users: `GET plex.tv/api/home/users` with a full Home member's token. Fields: `restricted` (managed) and `protected` (PIN needed).
- Switch: `POST plex.tv/api/home/users/{id}/switch`, `pin=` when protected. The response is XML with `authenticationToken`.
- The switch token is a plex.tv token. The server returns 401 for it. Call `plex.tv/api/v2/resources` with it and use each resource's `accessToken` on the server. The app's `getServers()`, `connect()` and `useServer()` already follow this path for one user.
- Rating limits: the server applies the restriction profile to movie and TV libraries. The client needs no filter of its own. Live TV is exempt.
- Store per device: the full member's token and the active user id. Store per user: the plex.tv token and the server record. `homeCache` becomes per user.
- Size: M. Most work is the picker and PIN-pad UI, the session split and the 401 path.

Open (not verified, no live test):
- Does the v2 users route return JSON? `request()` parses JSON only, so v1 XML needs a branch.
- Wrong-PIN error code, lockout, and switch-token expiry.
- Rating enforcement on hubs, search, on deck and metadata by `ratingKey`.
- One forum report says ratings are not enforced when the LAN is in the server's "allowed without auth" list. Test on this server.
- Decision for ticket 06: cache each user's token (skips the PIN on later switches) or ask for the PIN on every switch.
