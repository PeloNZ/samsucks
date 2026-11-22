# Music and photos: Plex API and Tizen playback limits

Type: research
Status: resolved
Blocked by: none

## Question

What do the Plex music API (play queues, tracks, albums) and photo API need? What can AVPlay and `<video>`/`<audio>` do on Tizen 4 (Chromium 56) for audio-only playback, gapless playback and the TV screen saver?

The answer sets the size of the music and photo items and shows which refactors they need.

## Answer

Findings: branch `research/music-photo-playback`, file `research/music-photo-playback.md` (local, not pushed). Nothing ran on a TV; every TV claim comes from Samsung docs, forum posts or other projects.

- Photos: size M. No AVPlay needed. Photo sections, item types 13 (photo) and 14 (album), full-screen images through `/photo/:/transcode` and the existing `Server.image()`. Photos can ship before music.
- Music: size L. The Plex calls are simple (artist sections, item types 8/9/10, `/children`, `/allLeaves`, `/:/timeline`). The TV behaviour is the risk.
- Build the play queue on the client first. Server play queues (`POST /playQueues`) come later.
- Gapless playback is not available: AVPlay has no `setNextPlaylist`, and no source confirms a second AVPlay instance on Tizen 4. Plan for a small gap between tracks.
- Audio formats: Samsung lists MP3, AAC, FLAC, OGG, WAV, ALAC and APE, with no model-year column. Convert Opus, DTS and AC3 through Plex.
- `app/config.xml` has `background-support="disable"`, so music stops when the user leaves the app. The screen saver can cut off audio and photo slideshows.
- Code that must change: `server.sections()` and `SUPPORTED_HUB_TYPES` are video-only; type checks sit in `nav`, `home`, `detail`, `search`, `library` and `tile`; `screens/player.js` (626 lines) mixes the playback session with the screen. Music needs a session in a module that outlives screens.
- ADR 0003: music waits for the item-presentation and playback-session refactors. ADR 0004: add adapter entries for artist, album, track, photoalbum and photo.

Open (not verified):
- The Plex music transcode URL: python-plexapi uses `/audio/...`, a forum post uses `/music/...`. Test both on the real server.
- First tests on the NU7090: audio-only AVPlay, FLAC/ALAC decode, `background-support="enable"`, and whether the screen saver or auto power-off stops audio.
