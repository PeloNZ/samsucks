# Choosing an external text subtitle during HLS play keeps the burned-in subtitle on screen

Status: ready-for-agent
Category: bug
Source: `/code-review medium` of branch `dev-filter-order-bug` (2026-11-24); confirmed by reading the code, not reproduced on a TV

## Agent brief
**Problem:** In HLS, `open()` in `app/js/playback/session.js:148-154` burns in a subtitle when `state.subStream` is not an external text stream (`!isSidecarText(...)`): an image subtitle such as PGS, or an embedded text one. `choose()` at line 337 then takes a shortcut: when the mode is already `hls`, the audio is unchanged and the new subtitle is external text, it only calls `syncSidecar()`. By then `state.subStream` already holds the new stream (line 329), so the code cannot tell that the running transcode has the old subtitle burned in. No reopen happens. The burned text stays in the video and the app draws the external subtitle over it.

**Repro (from the code):**
1. A file plays through HLS with an image subtitle chosen, so the transcode is started with `subtitles=burn`.
2. In the track panel, choose an external `.srt` for the same file.
3. `choose({ subtitle: srt })` runs. `wanted` is `hls`, `state.mode` is `hls`, `audio` is `undefined`, and `isSidecarText(srt)` is true, so it returns after `syncSidecar()`.
4. The video still shows the image subtitle. The `.srt` draws on top.

**Required behaviour:**
- The shortcut applies only when the running transcode has nothing burned in. If it has a subtitle burned in, `choose()` reopens the stream at the current position (`run(state.position)`), now without a burned subtitle.
- Turning subtitles off, or choosing an image or embedded text subtitle, keeps working as today (they already reopen).
- Choosing one external text subtitle after another during HLS (nothing burned) still avoids a reopen.

**Suggested fix:** remember in `open()` whether it burned a subtitle (a `burned` flag set where `burn` is computed, cleared for direct play), and add `&& !burned` to the shortcut at line 337. The test decides the final shape; test through `createPlayback`'s interface.

**Acceptance:**
- A failing test first in the playback session tests (`test/session.test.mjs`; the fake server and player already exist there): start HLS with an image subtitle, call `choose({ subtitle: <external srt> })`, assert a second `startTranscode` call with no `subtitleStreamID`. Watch it fail for the reason above.
- A test that two external subtitles in a row during HLS cause no reopen (keeps the shortcut).
- `tsc -p jsconfig.json` reports zero errors.
- `./scripts/dev.sh ./scripts/check.sh` passes.
- A human checks it on the TV with a PGS file: pick a subtitle, then an external one; one subtitle shows.

## Answer

`open()` in `app/js/playback/session.js` records whether the HLS transcode it started has a subtitle burned in (`burned`, set after `startTranscode` resolves, false for direct play). The `choose()` shortcut for external text subtitles now also requires `!burned`. With a subtitle burned in, `choose()` reopens at the current position without it. Two external subtitles in a row still do not reopen. Tests: "HLS: choosing an external subtitle while one is burned in reopens without the burned subtitle" and "HLS: choosing one external subtitle after another does not reopen" in `test/session.test.mjs`.

Open: a human checks it on the TV with a PGS file (pick a subtitle, then an external one; one subtitle shows).
