# Ambience restore in the screen lifecycle

Type: grilling
Status: open
Blocked by: none

## Question

Should the router restore ambience when a screen is revealed (deepening candidate 6)? Read `notes/architecture-deepening.md` candidate 6. Seven screens call `ambience.restore()` in `onShow`. Options: the router calls it, or the screen contract gains a field. What changes in `router.js` and `ui/backdrop.js`? Which screens must not restore (player)? Which test proves it without a DOM? Does this slice touch the scroll path?

Record the spec fields in the answer.
