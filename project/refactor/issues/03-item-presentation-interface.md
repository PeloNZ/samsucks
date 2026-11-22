# Item presentation: module interface

Type: grilling
Status: open
Blocked by: none

## Question

What is the interface of the item-presentation module (deepening candidate 1, review A5 and A6)? Read `notes/architecture-deepening.md` candidate 1 and ADR 0004 first.

- Interface: item + tile kind → what a view shows (art, title, subtitle, badge). Which kinds exist? Where do `heroArtPath`, `clearLogo`, `slimHub` and the `format.js` helpers go?
- Per-type adapter entries: how does a new type (track, album, photo) add one entry?
- Move `clearLogo` out of `home.js` so `detail.js` stops importing it. Fix the `heroArtPath` mismatch between home and detail.
- `tile.js` reads `session.server` only for image URLs. Does it take an image-URL function instead?
- Which tests survive through the interface? Does this slice touch the scroll path (perf gate)?

Record the spec fields in the answer.
