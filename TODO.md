# To do

Ranked by household value. None are started.

1. Library sort direction and filters: green flips direction; blue opens a filter panel (unwatched, genre, rating, collection). Size M. Depends on a live Plex check. Scope: `project/library-filters/scope.md`.
2. Playback info panel: `info` opens mode, streams, bitrate and transcode reason; dev builds add counters. Size M. Depends on nothing. Scope: `project/playback-info/scope.md`.
3. Photo library: photo sections, albums as grids, full-screen photos. Size M. Depends on a live Plex photo check. Scope: `project/photos/scope.md`.
4. Music (a Plexamp equivalent). Size L. Depends on a TV spike: audio-only AVPlay, FLAC and ALAC, `background-support`, screen saver. Scope: `project/music/scope.md`.
5. UI changes (assets, icons, fonts). Size S as one prototype ticket. Depends on the feature scopes. The goal is unknown.
6. Music now-playing redesign: a full-screen now-playing screen like the Spotify TV app, plus a MilkDrop-style visualiser. Size L. Depends on a TV spike: whether AVPlay audio exposes samples to Web Audio, and the frame cost of a canvas or WebGL visualiser on Chromium 56. No scope yet.
