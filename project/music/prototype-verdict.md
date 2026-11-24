# Music prototype: verdict

Checked 2026-11-24 by the user, on their own Plex server (no Plex Pass), in a desktop browser.
Prototype code: branch `dev-music-prototype`, commits `238f187`, `0e43b64`, `1f9a31f`, `2fa1678`, `176d88e` and `2f52fb7`. It is throwaway and loads in dev builds only.
The user ran the checks on `238f187`. `0e43b64` adds the three follow-ups below; the fake-library run covers them, the user's server has not.

## Question

Does layout A (Now-first), with a client queue and direct play, work for browse, play and queue on a plain server?

## Answer

Yes. Every check the user ran passed. Build the music feature in layout A.

## Results

| Check | Result |
|---|---|
| Music tab shows in the top bar | Pass |
| Home tab rows load from `/hubs/sections/{id}` | Pass |
| Play an album | Pass |
| Previous, Next, Shuffle, Repeat | Pass |
| Seek bar, 10 s steps | Pass |
| Up next: Enter jumps to a track | Pass |
| Back keeps music playing; chip shows the track | Pass |
| Opening a video stops the music | Pass |
| Artists tab and artist page | Pass |
| A track the browser cannot play (ALAC) | Not tried: no such track on the server |

The same flow also passes in `node tools/ui-check.mjs music` against a fake library (12 checks).

## Not tested

- Search and Playlists: not built in the prototype.
- Playback on a TV. The prototype used `<audio>` in a desktop browser. AVPlay, the track gap, background play and screen saver behaviour still need the NU7090 spike in `scope.md`.
- Server stations and mixes rows: Home shows whatever hubs the server returns. The user did not report which rows appeared.
- Transcode: the prototype direct plays only.

## Follow-ups from the user (applied in `0e43b64`)

1. Dropped the codec badge on now-playing.
2. Album tiles show "Artist · year" in every row and grid. The album page and now-playing already show the year.
3. The now-playing chip sits top right on every page, in the same place: the main Home, the music screens, the album page and the artist page (`1f9a31f`). The main Home no longer shows the server name, to make room, and no longer has a Home item in its top bar (`176d88e`); focus now enters the top bar on the first library. The music page's first tab is renamed from Home to Discover (`2f52fb7`); it keeps the server's rows. Back returns to the main Home. The chip is focusable on the music browse screen only. Opening now-playing from the chip on other pages is not built.

## Screenshots

These come from the fake-library run, not from the user's server. The art is a one-pixel placeholder.

| Screen | File |
|---|---|
| Music Home | `img/prototype-a-home.png` |
| Album page | `img/prototype-a-album.png` |
| Now-playing with Up next | `img/prototype-a-now-playing.png` |
| Chip on the music screen | `img/prototype-a-chip.png` |
| Chip on the artist page | `img/prototype-a-artist-chip.png` |
| Chip on the main Home | `img/prototype-a-main-home-chip.png` |
