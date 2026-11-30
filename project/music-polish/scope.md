# Music polish: scope

Notes from the user after the artist and album pages (`project/music-artist-album/`), 2026-11-30. Each item lists what the code does now. Turn this into `spec.md` and tickets before building.

## Remote and play state

1. **Media keys work anywhere; the chip shows the result.** Play, pause, next, previous, fast forward, rewind and stop act on the music from every screen, and the now-playing chip updates.
   - Now: `music/keys.js` handles `playpause`, `ff`, `rw`, `nexttrack` and `prevtrack` only. The remote's Play (415), Pause (19) and Stop (413) map to `play`, `pause` and `stop` (`platform/tizen.js:22-24`); no music handler takes them. The music keys run in the router's global handler, so a screen that takes a media key first stops it.
2. **Play acts at once on an album, artist, station or playlist.** No wait screen or second press.
3. **One play state everywhere.** While an album plays, now-playing shows Pause, and so do the Play buttons for that album on the album page, the artist page and Discover.
4. **Playing album mark.** Wherever the playing album's cover shows (tiles, album strip, Similar albums, Latest release), overlay the chip's quarter-note icon, a little transparent.

## Tiles

5. **Remove the played check mark from album tiles.** It does not help for music. Now: `present.js` gives every item the shared `watchedBadge`; `ui/tile.js:76` draws `✓` as `.done`.

## Up next list

6. **Columns line up.** In the now-playing Up next list, the artist name moves with the width of the track time. Every column must start at the same x on every row. Seen on *Around the Fur*, tracks 3 and 4.

## About text

7. **Keep the paragraphs.** The source has them: the Smashing Pumpkins bio has 12 line breaks, Black Sabbath 11, Chelsea Wolfe 8 (single `\n`, no blank lines). The bio box and the full-text panel collapse them; `white-space: pre-line` (Chromium 56 has it) would keep them. Check whether a single `\n` needs extra space between paragraphs.

## Album page layout

8. **Similar albums move below the album, full width.** Now they sit in the 400 px right column and run off the bottom of the screen with no scroll. New: a full-width grid under the album, the same tile size as the Albums library grid, normally below the screen; Down scrolls it into view.
9. **More room for About this album.** With Similar albums gone from the column, About this album takes the space. Its text drops 1 pt (now 28 px in `.album-side .about-bio`; 28 px is the body-text floor in the performance rules, so confirm the size).

## Artist page

10. **The album grid scrolls.** On an artist with many albums (Deftones), focus moves below the screen and the next row does not scroll into view.

## Navigation

11. **A fast way back to Home.** Left from Discover, the leftmost Music tab, opens Home at once, not one Back per screen.

## Open questions

- 3: does "Play state" also cover a playlist or station that plays, and the artist page Play when the queue holds that artist's tracks from another source?
- 9: 27 px is under the 28 px floor. Keep 28 px and give the box more lines, or allow 27 px here?
- 11: "Home" means the main Home (Movies and TV), not Music Discover?
- 5: remove the mark on music tiles only, or on video tiles too?
