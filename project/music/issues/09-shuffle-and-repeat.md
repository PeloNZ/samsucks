# 09: Shuffle and repeat

Status: resolved
Blocked by: 08

## What to build

Now-playing gets Shuffle and Repeat buttons. Shuffle turns the server shuffle on and off. Repeat cycles off, all, one.

- Shuffle on: `PUT /playQueues/{id}/shuffle`. Off: `PUT /playQueues/{id}/unshuffle`. The app never adds to an Up Next area.
- Repeat-all: when the last item ends, the TV calls `PUT /playQueues/{id}/reset` and plays the first item. The `repeat` parameter of `POST /playQueues` is not used.
- Repeat-one: the TV replays the current track and makes no server call.
- The buttons show their state (shuffle on, repeat all, repeat one).
- Behaviour on a queue of a whole artist follows the ticket 01 result.

Spec: `project/music/spec.md` (Play queue, decisions Q21).

## Acceptance criteria

- [x] Tests are written and seen failing first with the fake server: shuffle on and off call the right paths; repeat-all calls `reset` and plays the first item; repeat-one makes no call.
- [x] After a shuffle or a reset, Up next shows the new order.
- [x] Button states match the session state after each press.
- [x] The `music` ui-check scenario checks: Shuffle, Repeat.
- [x] Every new web API and CSS feature works in Chromium 56.
- [x] `tsc -p jsconfig.json` has zero errors; `./scripts/dev.sh ./scripts/check.sh` passes.

## Answer

Now-playing has Shuffle and Repeat after Next. Shuffle shows its state with `aria-pressed` and a coral mark; Repeat reads "Repeat", "Repeat all" or "Repeat one".

- `Server.changePlayQueue(id, action)` sends `PUT /playQueues/{id}/shuffle`, `/unshuffle` or `/reset`. `Server.playQueue` takes no `center` to read around the selected item.
- Shuffle: the session sends the PUT, then reads the window around the item that plays when the answer lands. The answer's own items are a window around the server's selection, which can lag the playing item (a failed timeline report, or Next while the PUT ran), so they serve only as a fallback when that read fails. A read sent before the new order is dropped. A second press while one is pending sends nothing; a stop or a new play drops a pending one.
- Repeat-all: at the real end of the queue (`atEnd`), the session waits for the last item's `stopped` report, sends `reset`, reads the window around the selected item and plays the first item. Next on the last item does the same. A failed window read in mid-queue stops playback, as before.
- Repeat-one: a track end opens the same item again, with no queue call. Each play keeps its own count, so a play the server counted is not scrobbled at the replay.
- Repeat state is session state; it is not sent to the server and is not stored.

Tests: `test/music-session.test.mjs` (shuffle, unshuffle, the three repeat states, and the races found in review) and `test/now-playing.test.mjs` (buttons, states, Up next order). "Shuffle off" passed when first written, because the shuffle code already chose `unshuffle` for a shuffled queue. ui-check `music`: Shuffle, Shuffle again, Repeat cycles. check.sh and tsc pass.

Chrome check (2026-11-29, dev build with the LAN shortcut, the user's server): Repeat states show as designed. Shuffle and unshuffle answered HTTP 404 on an album queue; `reset` answered 200. The LAN shortcut sends no token; the probe (row 8) got 200 with the account token. A failed shuffle leaves the button and Up next as they were and logs the error.

Not verified:
- Shuffle against the real server with an account token from the app (the probe used `curl`).
- A rare race: with repeat-all, Next on the last item while its 10 s report fires between the reset and the read can move the selection back to the last item, which then plays again. No test covers it.
