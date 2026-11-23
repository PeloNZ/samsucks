# Users and rating limits: scope

Type: grilling
Status: resolved
Blocked by: 01

## Question

What is the scope and size (S/M/L) of users + ratings: profile picker, PIN entry, per-user session, rating filter? What must stay out of the first version?

## Answer

Scoped in `project/users-ratings/spec.md` and built: user screen, PIN pad, per-user session and home cache, 401 routing, switch from Settings. The server enforces rating limits; the client has no filter. Size M. Tickets 02, 03, 04 and 07 wait for a human TV check, and ticket 01 waits for live Plex checks 1 to 6.
