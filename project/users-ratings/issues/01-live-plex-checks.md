# 01: Live Plex checks for Home users and rating limits

Status: ready-for-human
Blocked by: None (can start immediately)
Parent: `project/users-ratings/spec.md`

## What to build

Run the open checks 0 to 7 from the spec against the real server and plex.tv. Record each result in this file under `## Answer`. Run the rating checks as a managed user with a content-rating limit.

The recorded response shapes become the fake Plex used by tickets 02 to 09.

## Acceptance criteria

- [ ] Check 0: the plex.tv v2 Home users route. Record whether it returns JSON with id, title, thumb, restricted and protected. Record the answer for an account with no Plex Home.
- [ ] Checks 1 to 4: Home hubs, On Deck, Continue Watching, Search, a direct open by rating key, and library lists. Record pass or fail for each.
- [ ] Check 6: with the LAN in the server's "allowed without auth" list, record whether the limit still applies.
- [ ] Check 7: record the wrong-PIN response code, the lockout after repeated wrong PINs, and the user token's life. Map each to a status.
- [ ] Add a response sample for each plex.tv route to this file.
- [ ] README states that a server setting can let LAN clients skip rating limits, and how to fix it.

## Answer

(to be filled in)
