# 20: Close-out: TV bench and docs

Status: resolved
Blocked by: 07, 08, 09, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 21

## What to build

A human measures the finished feature on the NU7090 and the docs match the code.

- Run `__bench` before and after on the Music tab (Discover, Albums grid) and on now-playing. Record fps, p50, p95 and max frame time. Compare with the numbers before the Music work.
- Measure the gap between two tracks on the TV (the perf line in `project/music/scope.md`).
- Check each "Not verified" line left in `spec.md` and fix or remove it.
- Update `GLOSSARY.md` (music session, station, chip), the architecture section of `CLAUDE.md`, and `README.md` (the feature and the measurements).
- Run the release build and check it holds no dev code.

## Acceptance criteria

- [x] `__bench` results for the Music tab and now-playing are recorded in `README.md` with the device and date.
- [x] No frame time regression on existing screens.
- [x] The track gap is recorded in ms.
- [x] `spec.md` "Not verified" holds only questions that are still open.
- [x] `GLOSSARY.md`, `CLAUDE.md` and `README.md` describe the code as it is.
- [x] `./scripts/dev.sh ./scripts/check.sh` passes, including the release-bundle check.

## Answer

The docs part is done; the TV measurements are open for a human.

Done (2026-11-29, branch `dev-music-integration`):
- `spec.md` "Not verified" holds only open questions: Mix Builders, another client removing the stored queue, the play-count threshold, the screen saver and auto power-off, OGG, Opus and WMA on AVPlay, the transcoded mp3 stream on the TV, and shuffle on a playlist queue.
- `GLOSSARY.md` has Library, Station, Chip and Stored queue, and the Music tab, Library view and Music session entries match the code.
- `CLAUDE.md` (architecture) names the music session, the chip, `createLibrary`, `ui/library-parts.js`, `musicDirectPlay` and the registry's `views` and `searchHubTypes`.
- `README.md` describes music and the keys.
- `./scripts/check.sh` passes, including the release-bundle check (no dev code in the release bundle; the dev bundle has `startDevRemote`).

### TV check (human)

On the NU7090, with `./scripts/deploy.sh --dev`:

1. Bench the Music tab, Discover: open Music, then `tools/tveval.sh '__bench(["down","down","right","right"], 250)'`. Record fps, p50, p95 and max.
2. The Albums grid: open the Albums tab, then the same bench.
3. Now-playing: play an album, then `tools/tveval.sh '__bench(["down","down","up","up"], 250)'` (Up next and the buttons).
4. Existing screens: the same bench on Home and a Movies library grid. Compare with the README numbers and with the library-module baseline build `cee50fd` (library-module ticket 02); there must be no regression.
5. Track gap: play an album of short tracks and time the silence between two tracks (by ear or from the `music` log lines in `build/tv.log`). Record it in ms; `tv-spike.md` measured about 250–300 ms.
6. Record the results in `README.md` with the device and date, and tick the boxes above.

### TV result (2026-11-30, NU7090, Tizen 4.0)

Dev build of `dev-music-integration`. Three runs of each bench, by script through `tools/tveval.sh`; the numbers are also in `README.md`.

| Screen | Keys | fps | p50 | p95 | max |
|---|---|---|---|---|---|
| Music, Discover | down down right right | 50–54 | 17 | 24–50 | 72–78 |
| Music, Albums grid | down down right right | 54–56 | 17 | 23–26 | 26–60 |
| Now-playing | down down up up | 59–61 | 17 | 17–19 | 21–54 |
| Home (login skipped) | down down right right | 24–28 | 34–35 | 82–102 | 132–157 |
| Movies grid | down down right right | 47–49 | 17–20 | 36–43 | 58–82 |

Baseline `cee50fd`, same TV, same benches, login skipped: Home 26 fps (p50 33–34, p95 73–99, max 138–180); Movies grid 47–49 fps (p50 17, p95 39–44, max 61–88). No regression.

Track gap: 398, 407 and 423 ms on a flac album, from the last move of the old track's player clock to the first move of the new one. The clock moves every 20–30 ms, so each value is good to about ±30 ms. This is about 100 ms more than `tv-spike.md` measured; it is the clock gap, not a gap heard by ear.
