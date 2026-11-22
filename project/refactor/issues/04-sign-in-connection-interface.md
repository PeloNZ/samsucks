# Sign-in and connection: module interface

Type: grilling
Status: open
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
