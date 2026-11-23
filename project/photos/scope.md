# Photo library: scope

Status: needs-triage
Size: M
Depends on: a live Plex photo check (first ticket)
Source: `project/roadmap/issues/02-music-photo-playback-tizen.md`

## Scope

- Photo sections appear on Home and in the library list as a second feature on the registry (`app/js/features/`). Item types 13 (photo) and 14 (photo album) get registry entries: art, title, subtitle, row kind, open route.
- An album opens as a grid. A photo opens full screen through `/photo/:/transcode` and `Server.image()`. Left and right move to the next photo; Back returns to the grid.
- No AVPlay. No slideshow timer in the first version.
- Images are requested at the exact on-screen pixel size.

## First ticket

A live Plex check by a human: the photo section list, `/children` on an album, the `/photo/:/transcode` URL and its size parameters, and how the screen saver treats a still image on the NU7090. Record the response shapes for the fake Plex.

## Out of scope

- Slideshow, music over photos and the screen saver fix.
- Photo editing, tags, maps and faces.
- Music (see `project/music/scope.md`).

## Research

`project/photos/research.md`.

## Perf

Full-screen decode on Chromium 56 is untested. Measure photo-to-photo time on the TV.
