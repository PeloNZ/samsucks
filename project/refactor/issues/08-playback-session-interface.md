# Playback session: module interface and capabilities table

Type: grilling
Status: open
Blocked by: 02, 03

## Question

What is the interface of the playback session module (deepening candidate 2, review A7 and B5)? Read `notes/architecture-deepening.md` candidate 2, the answer on ticket 02, the answer on roadmap ticket 02 (music), and `screens/player.js`.

- Split `player.js` (626 lines): which parts stay in the view (OSD, track panel, up-next) and which move (direct-or-HLS choice, transcode decision, seek, timeline, track mapping)?
- `platform/capabilities.js`: the codec table per model year, from ticket 02. How does a TV report its year?
- The Plex server is injected. The fake player is the test adapter. What is the interface a fake must meet?
- Music needs a session that outlives screens, and must stop video (and the reverse). Does this slice leave room for that without building it? Is the event emitter needed here (fog item)?
- `player.js` imports `plex/client.request` directly. Remove that import.
- Which tests prove `decideMode`, `nextEpisode` and timeline reports? Which parts need a TV check?

Record the spec fields in the answer.
