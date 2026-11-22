# Item presentation: module interface

Type: grilling
Status: resolved
Blocked by: none

## Question

What is the interface of the item-presentation module (deepening candidate 1, review A5 and A6)? Read `notes/architecture-deepening.md` candidate 1 and ADR 0004 first.

- Interface: item + tile kind → what a view shows (art, title, subtitle, badge). Which kinds exist? Where do `heroArtPath`, `clearLogo`, `slimHub` and the `format.js` helpers go?
- Per-type adapter entries: how does a new type (track, album, photo) add one entry?
- Move `clearLogo` out of `home.js` so `detail.js` stops importing it. Fix the `heroArtPath` mismatch between home and detail.
- `tile.js` reads `session.server` only for image URLs. Does it take an image-URL function instead?
- Which tests survive through the interface? Does this slice touch the scroll path (perf gate)?

Record the spec fields in the answer.


## Answer

Decision: build one pure module. Accepted by the user in round 1 (Q1 to Q6).

### Spec fields

**Files**
- New: `app/js/present.js`, `test/present.test.mjs`.
- Edit: `ui/tile.js` (calls `present`; drops `artFor`, `titleFor`, `subFor`, badge rules), `screens/home.js` (drops `heroArtPath` and `clearLogo`; keeps `slimHub`), `screens/detail.js` (drops the `home.js` import and its own art rule), `screens/library.js` (reads `.meta`), `util/format.js` (drops `metaLine` and `progress`; keeps `duration`, `clock`, `uuid`, `episodeLabel`).
- `GLOSSARY.md`: Item, Tile kind, Presentation (added).

**JSDoc interface**
```js
/** @typedef {'poster'|'wide'|'grid'|'episode'|'hero'|'detail'} PresentKind */
/**
 * @typedef {object} Presentation
 * @property {string} art       Plex image path, not a URL. '' when none.
 * @property {string} logo      Plex clearLogo path. '' when none.
 * @property {string} title
 * @property {string} subtitle
 * @property {string} meta      The metaLine text.
 * @property {string} badge     '' | unwatched count | '✓'
 * @property {number} progress  0 to 1
 */
/** @param {object} item Plex metadata. @param {PresentKind} kind @returns {Presentation} */
export function present(item, kind) {}
```
- Pure: no DOM, no `session`, no `server`. A field a kind does not use is `''` or `0`.
- Screens choose pixel sizes and call `server.image()`.
- Per-type entries: `TYPES = { episode, season, show, movie }`, each a partial `{ art(item, kind), title(item, kind), subtitle(item, kind), badge(item) }`. A `default` entry covers the rest, per field. A new type (track, album, photo) adds one entry in `present.js`. Open and play stay in `nav.js`. The feature registry stays out of scope (ADR 0003).

**Helper moves**
- `clearLogo` becomes `present().logo`; `detail.js` stops importing `home.js`.
- `heroArtPath` becomes `present(item, 'hero').art`. Home and detail share it. Behaviour change: a season in detail uses `grandparentArt`.
- `slimHub` stays in `home.js` (cache field list, not a display rule).
- `tile.js` keeps reading `session.server`. The image-function seam goes to ticket 09 (tile pool).

**Tests** (`test/present.test.mjs`, pure, expected values from worked examples)
- Episode in `poster`, `wide` and `episode` kinds.
- Season art and subtitle.
- Show badge: 8 episodes, 3 viewed gives `5`; all viewed gives `✓`.
- Movie watched gives `✓`; a partly watched movie gives no badge.
- `hero` art for episode and season uses `grandparentArt`.
- `meta` for episode, show and movie.
- The open bug test for the stale season response is a different slice (ticket 05).

**Perf check**: on the scroll path (`fillTile` runs on every recycle). Record `__bench` fps and p95 on the dev TV for a row scroll and a grid scroll, before and after. No p95 regression. If p95 regresses, `present` writes into a caller-supplied object.

**Size**: M (six files, one new module, TV bench).

**Unblocks**: music (track, album, artist tiles) and photo tiles: one `TYPES` entry each, no edits in `tile.js`, `home.js` or `detail.js`. Also unblocks ticket 09 (tile pool).

**Fog**: none cleared. `slimHub` keeps its own field list; if a new type adds fields the presenter reads, the list must grow too.
