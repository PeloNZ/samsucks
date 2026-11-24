# 08: Now-playing with Up next

Status: ready-for-agent
Blocked by: 06

## What to build

Play opens the now-playing screen (layout A). The user sees the cover, what plays, a seek bar and the next tracks, and can pause, skip and jump to a track.

- Cover on the left, 600 px. On the right: title, "Artist · Album (year)", "Playing from".
- The seek bar with times, then the buttons Previous, Play/Pause, Next. (Shuffle, Repeat and Star come in tickets 09 and 17.)
- Up next shows 5 rows. ▼ from the buttons enters the list. Enter on a row jumps to that item.
- The page has no codec badge.
- The background uses the cover's `UltraBlurColors` through `ui/backdrop.js`.
- Previous at the start of a track reopens the track.
- Focus does not wrap; the list has a scroll indicator when it is longer than one page.
- Buttons have an `aria-label`.

Spec: `project/music/spec.md` (Now-playing, screen sketches). Prototype screenshot: `project/music/img/prototype-a-now-playing.png`.

## Acceptance criteria

- [ ] Tests are written and seen failing first for the session actions this screen calls: pause, resume, previous, next, jump to an item, refill the window within 10 items of its end.
- [ ] Play on an album page opens now-playing.
- [ ] Previous, Play/Pause and Next work; Next at the last item follows the repeat rule (ticket 09 adds repeat; here playback stops).
- [ ] Up next shows 5 rows; Enter jumps.
- [ ] The backdrop uses `UltraBlurColors`; with no value it falls back to the current backdrop colour.
- [ ] Only `transform` and `opacity` animate. No DOM nodes are created while the list scrolls.
- [ ] The `music` ui-check scenario checks: Play opens now-playing, Next, Up next Enter.
- [ ] Every new web API and CSS feature works in Chromium 56.
- [ ] `tsc -p jsconfig.json` has zero errors; `./scripts/dev.sh ./scripts/check.sh` passes.
