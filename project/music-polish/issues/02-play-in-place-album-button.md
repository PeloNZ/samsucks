# 02: Play in place, and Play/Pause on the album page

Status: ready-for-agent
Blocked by: 01
Spec: `project/music-polish/spec.md`
User stories: 13–23

## What to build

Play, Shuffle and Enter on a track start music and keep the user on the screen they are on. `nav.playMusic` no longer opens now-playing; it starts the session's play and reports failure as now. `nav.openMusic` (the chip) still opens now-playing.

A play request sets the session's source at once, before the server answers. The session's `state()` gains a fourth value, `loading`, for the time before the first track starts. Listeners hear one change on the press and one when the first track starts. The session and its facade gain `isSource(kind, ratingKey)`: true when the session's source (loading, playing or paused) is that kind and item.

The album page's Play button is the first button to use this. It shows Pause when its album is the session's source and the state is not `paused`; otherwise it shows Play. It redraws on `onChange`. A press on the button for the current source cancels the play while it loads, pauses while it plays and resumes while it is paused. A press for another source starts that source. While `loading`, the media keys `stop`, `pause` and `playpause` cancel the waiting play.

## Acceptance criteria

- [ ] Play on an album, artist, station or playlist starts music and the screen stays the same. Shuffle and Enter on a track do the same.
- [ ] The chip shows the track when it starts. OK on the chip still opens now-playing.
- [ ] The album page Play button shows Pause on the press, before the queue is ready.
- [ ] A press on Pause while the queue loads cancels the play; the state goes back to `stopped`.
- [ ] Stop, Pause and Play/Pause keys cancel a waiting play.
- [ ] The album page button toggles: Pause pauses, then Play resumes.
- [ ] The album page button shows Play while another source plays, and a press starts this album.
- [ ] Session tests cover `isSource` before the queue returns, while playing, while paused and after stop, and the cancel of a waiting play.
- [ ] Tests drive the public interface (key actions, session, screens through the fake DOM). Mocks only at `fetch`, the audio player, the clock and the store. Expected values come from the spec and the fixtures.
- [ ] `./scripts/dev.sh ./scripts/check.sh` passes.

## Notes

Key and session work: no TV `__bench`.
