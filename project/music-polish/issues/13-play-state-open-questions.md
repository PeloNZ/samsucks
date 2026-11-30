# 13: Play state open questions

Status: needs-triage
Blocked by: None
Spec: `project/music-polish/spec.md`

## Questions

The code review of the integration branch raised three behaviours that the spec does not settle. The code follows the spec's wording today.

1. **Media keys while a new play loads.** While a play loads, `state()` is `loading` even if an older queue still plays or is paused. Play, Pause and Play/Pause then act on the waiting play, not on the older queue. Should the keys act on the older queue until the new one starts?
2. **Cancel of a waiting play.** A cancel calls `stop()`, which also stops the older queue. The spec calls it "a stop the user asks for". Should a cancel drop only the waiting play and leave the older queue playing?
3. **Re-entry into Similar albums.** Down into the grid always focuses the first tile. `project/music/samsung-tv-design-rules.md` §2 says re-entry restores the last item. Should the grid remember its last tile?
