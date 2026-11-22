# 04: Detail screen cut off at top: fix and measure

Status: needs-triage
Blocked by: 03

## What to build
The detail screen shows the full clear logo and no dark band on the 2018 NU7090. This ticket changes the CSS rule that ticket 03 found. The detail screen must look the same as before in the desktop browser. If the trigger is the `.detail-art` mask, move the fade into the existing `.detail-art .hero-fade` gradient instead of a mask.

Skip test-first: this is a GPU rendering bug on the TV, and `node:test` cannot see it.

- [ ] Change only the rule that 03 found.
- [ ] With a release build on the NU7090, the item recorded in 03 and five other movie items show the full logo and no band.
- [ ] In the desktop browser (`scripts/web.sh`), the detail fade looks the same as before.
- [ ] On the TV, `__bench(["right","left","down","up"], 250)` p95 is no worse than the 03 baseline.
- [ ] `./scripts/dev.sh ./scripts/check.sh` passes.
