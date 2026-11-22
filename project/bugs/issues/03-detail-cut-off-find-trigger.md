# 03: Detail screen cut off at top: find the trigger on the TV

Status: needs-info
Blocked by: None (can start immediately)
Source: user bug report with a photo, 2026-11-22

## Problem
On the 2018 NU7090 (Tizen 4.0, Chromium 56, release build), some movie detail screens show a dark navy band across the top ~290 px of the screen. The band covers the top of the clear logo. It stays until the user leaves the screen; key presses do not clear it. It happens on some items, not all. Seen on Avengers: Infinity War.

## Evidence from the code (not checked on the TV)
- The layout puts `.detail-body` 140 px from the top. The logo is at most 210 px tall, so the layout puts it fully on screen.
- The hero art comes before the body in the DOM. No element sits above the body in a release build.
- The band covers the full 1920 px width. `.detail-body` is 1728 px wide and starts at x=96, so the band does not come from the body layer.
- The band height (~290 px) is about one row of Chromium GPU raster tiles (viewport height / 4, rounded up).
- Hypothesis: a compositor tile artifact. The likely causes are the full-screen `.detail-art` layer (two `-webkit-mask-image` layers plus `-webkit-mask-composite`, `will-change: opacity`) and the two `.hero-img` layers (`will-change: opacity`).

## What to do
Reproduce on the NU7090 with a dev build. Show that the DOM layout is correct while the band shows. Find the single CSS rule that removes the band.

- [ ] Find an item that shows the band with a dev build (`deploy.sh --dev`). Record its title.
- [ ] While the band shows, `tools/tveval.sh "document.elementFromPoint(300,200).className"` returns `detail-logo` or another body child.
- [ ] While the band shows, the logo's `getBoundingClientRect().top` on the visible detail screen is near 140.
- [ ] If either check fails, record the result and set this ticket to `needs-triage`: the bug is layout, not compositing.
- [ ] Run live `__css` A/B tests one at a time and reload the item between tests. Record which test removes the band:
  - `.detail-art{-webkit-mask-image:none}`
  - `.detail-art{will-change:auto}`
  - `.hero-img{will-change:auto}`
  - `.detail-body{will-change:auto}`
- [ ] Record a `__bench(["right","left","down","up"], 250)` baseline on the same detail screen.
- [ ] Append the results under `## Comments`, then mark 04 `ready-for-agent`.

## Comments

2026-11-22: The band did not reproduce on the NU7090 with a dev build, so no trigger was found and no A/B test or baseline was run. Next step: find the item and conditions that show the band. The report was Avengers: Infinity War on a release build. Ticket 04 stays blocked until 03 has a trigger.
