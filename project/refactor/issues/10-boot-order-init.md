# Boot order: which modules get `init()`

Type: grilling
Status: open
Blocked by: 04

## Question

Which modules replace import-time work with `init()` (review A2), and in what order does `app.js` `boot()` call them? Read review A2, the answer on ticket 04, and these import-time effects: `input.js` (`keydown` listeners), `session.js` (reads `localStorage`), `plex/client.js` (client ID), `util/log.js` (error handlers). Does each module export `init()` or a factory? Which tests lose their global fakes? How does the desktop run of unbundled `app/` keep working?

Record the spec fields in the answer.
