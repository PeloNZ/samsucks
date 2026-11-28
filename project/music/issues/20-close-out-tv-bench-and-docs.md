# 20: Close-out: TV bench and docs

Status: ready-for-human
Blocked by: 07, 08, 09, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 21

## What to build

A human measures the finished feature on the NU7090 and the docs match the code.

- Run `__bench` before and after on the Music tab (Discover, Albums grid) and on now-playing. Record fps, p50, p95 and max frame time. Compare with the numbers before the Music work.
- Measure the gap between two tracks on the TV (the perf line in `project/music/scope.md`).
- Check each "Not verified" line left in `spec.md` and fix or remove it.
- Update `GLOSSARY.md` (music session, station, chip), the architecture section of `CLAUDE.md`, and `README.md` (the feature and the measurements).
- Run the release build and check it holds no dev code.

## Acceptance criteria

- [ ] `__bench` results for the Music tab and now-playing are recorded in `README.md` with the device and date.
- [ ] No frame time regression on existing screens.
- [ ] The track gap is recorded in ms.
- [ ] `spec.md` "Not verified" holds only questions that are still open.
- [ ] `GLOSSARY.md`, `CLAUDE.md` and `README.md` describe the code as it is.
- [ ] `./scripts/dev.sh ./scripts/check.sh` passes, including the release-bundle check.
