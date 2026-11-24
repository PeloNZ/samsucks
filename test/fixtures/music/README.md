# Music fixtures

Invented ids and names. Hand-written from the Plex API shapes. Ticket 01 (server probe) has not run, so no file was checked against a real server: every shape here is unverified.

- `sections.json`: `GET /library/sections` with one section of type `artist` (Music; an audiobook library has the same type).
- `albums.json`: `GET /library/sections/{id}/all?type=9&sort=titleSort`. Album fields used: `title`, `parentTitle` (artist), `year`, `thumb`.
- `artists.json`: `GET /library/sections/{id}/all?type=8&sort=titleSort`. Artist fields used: `title`, `thumb`, `childCount` (album count; unverified that the server sends it for artists).
- `hubs.json`: `GET /hubs` with an album hub. The main Home must not show it.
