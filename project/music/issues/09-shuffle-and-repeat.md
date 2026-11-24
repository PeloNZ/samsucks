# 09: Shuffle and repeat

Status: ready-for-agent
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

- [ ] Tests are written and seen failing first with the fake server: shuffle on and off call the right paths; repeat-all calls `reset` and plays the first item; repeat-one makes no call.
- [ ] After a shuffle or a reset, Up next shows the new order.
- [ ] Button states match the session state after each press.
- [ ] The `music` ui-check scenario checks: Shuffle, Repeat.
- [ ] Every new web API and CSS feature works in Chromium 56.
- [ ] `tsc -p jsconfig.json` has zero errors; `./scripts/dev.sh ./scripts/check.sh` passes.
