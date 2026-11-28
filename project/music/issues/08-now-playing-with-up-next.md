# 08: Now-playing with Up next

Status: resolved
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

- [x] Tests are written and seen failing first for the session actions this screen calls: pause, resume, previous, next, jump to an item, refill the window within 10 items of its end.
- [x] Play on an album page opens now-playing.
- [x] Previous, Play/Pause and Next work; Next at the last item follows the repeat rule (ticket 09 adds repeat; here playback stops).
- [x] Up next shows 5 rows; Enter jumps.
- [x] The backdrop uses `UltraBlurColors`; with no value it falls back to the current backdrop colour.
- [x] Only `transform` and `opacity` animate. No DOM nodes are created while the list scrolls.
- [x] The `music` ui-check scenario checks: Play opens now-playing, Next, Up next Enter.
- [x] Every new web API and CSS feature works in Chromium 56.
- [x] `tsc -p jsconfig.json` has zero errors; `./scripts/dev.sh ./scripts/check.sh` passes.

## Answer

Play, Shuffle and Enter on a track of an album or playlist page open now-playing (`app/js/screens/nowplaying.js`): cover (600 px), title, "Artist · Album (year)", "Playing from", a seek bar with times, Previous / Play-Pause / Next with `aria-label`s, and 5 Up next rows. Focus does not wrap; a scroll indicator shows past 5 rows. Enter on a row jumps to it. The backdrop uses the source's `UltraBlurColors`, else the current colour (`backdrop.currentColors()`). The screen closes when playback stops.

Session API (`music/session.js`, also on `music`): `next`, `previous` (restarts the track after 3 s or on the first held item, else plays the item before), `jump(playQueueItemID)`, `pause`, `resume`, `seek(ms)`, `time`, `duration`, `state` (`playing`/`paused`/`stopped`), `upNext`, `source`. `onChange` fires on pause, resume and window reads. Every action does nothing when stopped.

Player API (both backends): `pause`, `resume`, `seek(ms)`, `time`. AVPlay keeps a paused flag, so a pause before prepare ends stays paused. Previous uses `restart()`, never `seekTo(0)`.

Tests: `test/now-playing.test.mjs`, plus additions to the audio-player, music-session and album-screen tests. The ui-check `music` scenario covers Play, pause, Next, Previous, an Up next jump and the close at the queue end; its tracks are 2 s long. The backdrop colour has a unit test only.

Deviations: Previous follows the 3 s rule above, not "at the start of a track" literally. Play, Shuffle and track Enter all open now-playing.

Follow-ups:
- Previous cannot reach items before the held window.
- Enter on an Up next row that no longer exists does not re-render.

Not verified: playback on the TV.

Review fixes (`023bae0`):
- `playMusic` in `nav.js` plays a source, then opens now-playing. The album, playlist and artist pages all use it, so Play all on the artist page now opens now-playing too.
- `now-playing` is in the `SCREENS` table (ADR 0006).
- The backdrop reads the current track's album `UltraBlurColors` through `server.metadata(parentRatingKey)` and follows track changes. Queue items carry no `UltraBlurColors`. A real PMS answer for that call is unverified.
- `PlaySource` is one `{ kind: 'album' | 'artist' | 'playlist', item }` shape.
- Previous on a paused track sends the `playing` report.
- The `clock` duplicate is gone; `pad` and `trackCount` live in `util/format.js`.
