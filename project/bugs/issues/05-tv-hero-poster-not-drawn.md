# Hero poster is not drawn on the TV

Status: resolved
Source: owner report with two photos, 2026-11-22
Photos: `~/Downloads/PXL_20261122_094956666.jpg` (desktop, poster drawn), `~/Downloads/PXL_20261122_095003197.jpg` (TV, no poster). They are not in the repo.

## Problem
On the Detail screen the full-size poster should fill the background behind the text. On the dev TV (2018 NU7090, Tizen 4.0) it did not show. The screen showed only the blurred colour gradient from the ambience layer. The Home hero poster (top right) did not show either. A desktop browser drew both.

On Detail the dark fade that sits on the poster was missing too. Text, logo and buttons drew normally.

## Cause
The TV draws nothing for an element that has two mask layers combined with `-webkit-mask-composite`. `.detail-art` and `.home-art` both used two gradients in `-webkit-mask-image` with `-webkit-mask-composite: source-in`. The poster and `.hero-fade` are children of those elements, so both vanished.

Evidence, read from the TV with `tools/tveval.sh` on 2026-11-22:
- The poster was loaded and in the page: `img.hero-img.on` with `complete` true, `naturalWidth` 1920, `opacity` 1, `display` block. The stacking order was correct: the poster was above the ambience canvases.
- Live CSS variants on the TV, each judged by the owner by eye:
  - Detail, both masks with `source-in` (original): poster missing.
  - Detail, `will-change` removed: poster missing.
  - Detail, one mask with `source-in` still declared: poster missing.
  - Detail, both masks with `-webkit-mask-composite: source-over`: poster shown.
  - Detail, no mask: poster shown.
  - Home, both masks with `-webkit-mask-composite: destination-in`: poster missing.
  - Home, one horizontal mask with `source-over`: poster shown.
  - Home, both masks with `source-over` (a union): poster shown, hard left and bottom edges.
  - Home, no mask: poster shown, hard edges.
  - Home, the horizontal mask on `.home-art` and the vertical mask on `.home-art .hero-img` (no composite): poster shown, soft edges.

Not caused by the Plex Home users work: that branch touches no hero, Detail, backdrop or image code. The build of `chris-dev` was not run on the TV, so how long this has been broken is not known.

## Fix
`app/css/app.css`:
- `.detail-art` has no mask. The existing `.hero-fade` darkens the left and the bottom. The owner confirmed Detail looks right.
- `.home-art` has one mask, the left fade. `.home-art .hero-img` has one mask, the bottom fade. Nesting two single masks intersects them without `-webkit-mask-composite`. The owner confirmed the poster shows with soft edges.
- A comment on each rule states why.

## Home hero frame cost on the NU7090
`__bench(['right','right','left','left','right','right','left','left'], 250)` on Home as Hazel, 2026-11-22. Same build, CSS changed live:

| Variant | fps | p50 ms | p95 ms | max ms |
| --- | --- | --- | --- | --- |
| As shipped (nested masks, crossfade) | 30 | 37 | 59 | 86 |
| No masks, crossfade | 29 | 33 | 58 | 270 |
| Masks, no crossfade | 34 | 31 | 56 | 126 |
| No masks, no crossfade | 43 | 23 | 35 | 66 |
| Poster hidden (`.hero-art{display:none}`) | 44 | 23 | 33 | 37 |

Drawing the poster costs nothing by itself. The cost comes from the 600 ms opacity crossfade of `.hero-img` and from the masks, each about 10 to 14 fps. The README says hero masks and poster fade-ins made no measurable difference. That was measured on the 2022 Q60B and does not hold on the 2018 NU7090. Before this fix the poster never drew here, so the cost was hidden.

## Open question
- Decide whether Home accepts about 30 fps on row moves, or drops the crossfade on `.hero-img` (about 34 fps with masks, 43 fps without masks too). Without masks the poster has hard left and bottom edges.
- Detail frame cost was not measured.
- The README performance note should say the NU7090 result differs from the Q60B.
