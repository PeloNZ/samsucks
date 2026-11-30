# Music polish

Status: ready-for-agent
Date: 2026-11-30
Scope: `project/music-polish/scope.md`
Rules: CLAUDE.md performance rules, `project/music/samsung-tv-design-rules.md`

## Problem Statement

The music pages work, but they do not behave as one player. The remote's Play, Pause and Stop keys do nothing to music, and a screen that takes a media key first blocks it. Play on an album, artist, station or playlist waits for the server and then jumps to now-playing, so the user loses their place. A Play button never shows Pause, so the user cannot tell which album plays or pause it where they are. Album covers do not show which album plays.

Smaller faults add up. Album tiles show the video-style ✓ for "played", which means nothing for music. In the Up next list the artist column moves with the width of the track time. Artist bios lose their paragraphs. On the album page, Similar albums sit in a narrow right column and run off the bottom of the screen with no scroll. On an artist with many albums, focus moves below the screen. To get from Music back to Home the user presses Back once per screen.

## Solution

Music becomes one play state that every screen shows and every media key controls:

- The remote's media keys act on music from every screen except the video player. Stop ends playback and the chip shows the stored queue, ready to resume. Play with nothing playing resumes the stored queue.
- Play on an album, artist, station or playlist starts it in place. The button turns to Pause at once. The chip shows the track when it starts. Now-playing opens only from the chip.
- Every Play button for the source that plays shows Pause. Every cover of the album that holds the current track carries the chip's quarter-note mark.
- Album tiles lose the ✓. The Up next columns line up. Bios keep their paragraphs, with a half-line gap between them.
- On the album page, Similar albums become a four-column grid below the album, and About this album takes the freed column and runs down beside the grid. The artist page's album grid scrolls with focus.
- Left on the Discover tab opens Home at once.

## User Stories

### Media keys

1. As a listener, I want the remote's Play/Pause key to pause and resume music on every screen, so that I can control music without opening now-playing.
2. As a listener, I want the remote's Pause key to pause music on every screen, so that a remote with separate Play and Pause keys works.
3. As a listener, I want the remote's Play key to resume paused music on every screen, so that a remote with separate Play and Pause keys works.
4. As a listener, I want the remote's Stop key to stop music on every screen, so that I can end playback with one press.
5. As a listener, I want the chip to show the stored queue after Stop, so that I can resume later.
6. As a listener, I want Play or Play/Pause with nothing playing to resume the stored queue on the screen I am on, so that one key brings back my music.
7. As a listener, I want Next and Previous to change track on every screen, so that I can skip without opening now-playing.
8. As a listener, I want Fast forward and Rewind to seek 10 seconds on every screen, so that I can move inside a track from anywhere.
9. As a listener, I want media keys to reach music even when the screen I am on uses those keys for something else, so that the remote always controls what I hear.
10. As a viewer, I want Play on a focused movie or episode tile to play it when no music plays or is paused, so that the shortcut I use today still works.
11. As a viewer, I want the video player to keep every media key, so that the keys control the video I am watching.
12. As a listener, I want the chip to update after each media key, so that I see the result of each press.

### Play in place

13. As a listener, I want Play on an album to start the album and keep me on the album page, so that I keep my place.
14. As a listener, I want Play on an artist to start the artist and keep me on the artist page, so that I keep my place.
15. As a listener, I want Play on a station to start the station and keep me where I am, so that I keep my place.
16. As a listener, I want Play on a playlist to start the playlist and keep me on the playlist page, so that I keep my place.
17. As a listener, I want Shuffle and Enter on a track to start play in place too, so that every play action behaves the same.
18. As a listener, I want the Play button to show Pause on the press, before the queue is ready, so that I know the press worked.
19. As a listener, I want a press on Pause while the queue is still being made to cancel the play, so that I can change my mind.
20. As a listener, I want the chip to show the track as soon as it starts, so that I see what plays.
21. As a listener, I want to open now-playing from the chip, so that I can still reach the full player.

### One play state

22. As a listener, I want the album page's Play button to show Pause while that album plays, so that I can pause it there.
23. As a listener, I want a press on Pause to pause the music, and a press on Play then to resume it, so that the button toggles.
24. As a listener, I want the artist page's Play button to show Pause while that artist plays from that button, so that I can pause it there.
25. As a listener, I want the playlist page's Play button to show Pause while that playlist plays, so that I can pause it there.
26. As a listener, I want a station's Play to show Pause while that station plays, so that I can pause it there.
27. As a listener, I want a Play button to show Play while another source plays, so that a press starts that source.
28. As a listener, I want the artist page's Play to stay Play while one of that artist's albums plays from the album page, so that the button means "play this artist".
29. As a listener, I want now-playing's Play/Pause button and every page's Play button to agree, so that I see one state everywhere.
30. As a listener, I want every Play button to change when the state changes from a media key or from now-playing, so that no button shows an old state.

### Playing album mark

31. As a listener, I want the playing album's tile in the Albums grid to show the quarter-note mark, so that I can find it.
32. As a listener, I want the mark on the playing album's cover in the album strip, so that I see which album plays.
33. As a listener, I want the mark on the playing album in Similar albums, so that I see it there too.
34. As a listener, I want the mark on the playing album in Latest release and the artist page's album tabs, so that I see it there too.
35. As a listener, I want the mark on the playing album in Discover rows and Search, so that I see it everywhere its cover shows.
36. As a listener, I want the mark to stay while the album is paused, so that I can find what I paused.
37. As a listener, I want the mark to go after Stop, so that it shows only what is loaded.
38. As a listener, I want the mark a little transparent, so that the cover stays visible.
39. As a listener, I want the mark to move when the track changes to another album, so that it follows the music.

### Tiles

40. As a listener, I want album and other music tiles without the played ✓, so that the tiles carry no mark that means nothing for music.
41. As a viewer, I want movie and episode tiles to keep their ✓ and unwatched counts, so that I still see what I watched.

### Up next list

42. As a listener, I want every column of the Up next list to start at the same x on every row, so that the list reads as a table.
43. As a listener, I want the artist name to stay in place whatever the width of the track time, so that rows do not move.

### About text

44. As a listener, I want an artist bio to keep its paragraphs in the bio box, so that I can read it.
45. As a listener, I want the full-text panel to keep the paragraphs, so that a long bio reads well.
46. As a listener, I want a half-line gap between paragraphs, so that I can see where each starts.
47. As a listener, I want About this album to keep its paragraphs the same way, so that every About text reads the same.

### Album page layout

48. As a listener, I want Similar albums in a grid below the album, beside About this album, so that I can see all of them.
49. As a listener, I want Similar albums tiles the same size as the Albums library grid, so that the pages look the same.
50. As a listener, I want Down from the last track to move focus into Similar albums and scroll them into view, so that I can reach them.
51. As a listener, I want Down from the bottom of the right column to move focus into Similar albums, so that I can reach them from there too.
52. As a listener, I want Up from the top row of Similar albums to return to where I was above, so that I do not lose my place.
53. As a listener, I want Back from Similar albums to return to the top of the album page, so that one press brings back the album.
54. As a listener, I want About this album to use the column that Similar albums left, so that I can read more of it.
55. As a listener, I want About this album to stay at 28 px, so that I can read it from the sofa.

### Artist page

56. As a listener, I want the artist page's album grid to scroll when focus moves below the screen, so that I can see the focused album.
57. As a listener, I want the grid to scroll back when focus moves up, so that the focused album stays on screen.

### Navigation

58. As a listener, I want Left on the Discover tab to open Home at once, so that I do not press Back once per screen.
59. As a listener, I want Back from that Home to work as Home always does, so that nothing surprises me.
60. As a listener, I want Left inside Discover rows to keep moving through the row, so that the rows work as before.

## Implementation Decisions

### Media keys

- The music key handler runs in the router's before-screen hook, which already exists. App boot passes it there instead of into the global handler. The chip's key handling stays in the global handler.
- The music handler takes `play`, `pause`, `stop`, `playpause`, `ff`, `rw`, `nexttrack` and `prevtrack`.
- While the music session state is `loading`, `playing` or `paused`, the handler takes every one of these keys, on every screen except the video player. It tells the video player apart by a flag on the screen object (for example `ownsMediaKeys: true`) that the router exposes for the top screen. It does not import the player screen.
- While the state is `stopped`, the hook takes no key. The top screen gets `play`/`playpause` first (to play a focused video tile). If no screen takes it, the global handler resumes the stored queue in place: it calls the session's resume of the stored queue and does not open now-playing.
- `play` resumes, `pause` pauses, `stop` calls the session's `stop()`. While `loading`, `stop`, `pause` and `playpause` cancel the waiting play. After `stop()` the session keeps the stored queue, so the chip shows it as resumable.
- Music screens remove any media-key handling of their own.

### Play in place

- `nav.playMusic` no longer opens now-playing. It starts the session's play and reports failure as now. `nav.openMusic` (the chip's route) still opens now-playing.
- A play request sets the session's source at once, before the server answers, so a Play button can show Pause on the press. The session's `state()` gains a fourth value, `loading`, for this gap. Listeners hear one change on the press and one when the first track starts.
- A press on a Play button whose source is the session's source:
  - while the queue is being made: the session cancels that play (a stop the user asks for, which already cancels a waiting play);
  - while playing: pause;
  - while paused: resume.
- A press on a Play button for any other source starts that source.

### Session interface

- New queries on the music session and its facade:
  - `isSource(kind, ratingKey)`: true when the session's source (playing, paused or being made) is that kind and item. Play buttons and Shuffle use it.
  - `currentAlbumKey()`: the album `ratingKey` (`parentRatingKey`) of the current track while playing or paused, else null. The note mark uses it.
- Both change only through the existing `onChange` event, so screens and tiles re-render from one event.

### Play buttons

- Each Play button (album page, artist page hero, playlist page, now-playing, station tiles and Discover entries that play a source) reads `isSource` and the session state, and redraws on `onChange`. Label and icon: Pause when its source is the session's source and the state is not `paused`; else Play.
- The artist page's Play matches only an `artist` source for that artist. An album of that artist playing from the album page does not light it.

### Playing album mark

- The note mark is one shared overlay element on the tile, drawn from the chip's quarter-note icon, at partial opacity. It shows when the tile's item is an album and its `ratingKey` equals `currentAlbumKey()`.
- Pooled tiles (rows and grids) set or clear the mark when they bind an item and when `onChange` fires. Tiles do not create DOM nodes while scrolling: the overlay exists in each pooled tile and toggles a class.
- The mark covers every surface that shows album covers: the Albums library grid, Discover rows, Search, the artist page's album tabs and Latest release, the album strip and Similar albums.

### Tiles

- Music item types get no played badge. The music feature module declares its own badge (none) instead of the default `watchedBadge`. Movies and TV keep theirs.

### Up next list

- Each Up next row lays out its columns with fixed widths (or a fixed-width time column), so that every column starts at the same x on every row. The fix lives in the shared row layout, not in a per-row correction.

### About text

- The shared About part (the bio box and the full-text panel, on the artist and album pages) splits the text on `\n` into paragraph elements with a half-line margin between them. Empty paragraphs are dropped. This works on Chromium 56.

### Album page layout

- Similar albums leave the right column and become a four-column pooled grid under the album, left of the right column, with the Albums library grid tile kind. The grid starts below the screen. The right column runs down beside it.
- The album page gets a vertical scroll that moves the page by `transform` when focus enters or leaves the grid.
- Focus: Down from the last track or the bottom of the right column enters the grid's top row. Up from the grid's top row returns to the focus held before. Back from the grid returns focus to the top of the page (the Play button) and scrolls back.
- About this album fills the right column. The text stays 28 px; the box shows more lines.

### Artist page

- The artist page's album grid scrolls so that the focused row stays on screen, as the Albums library grid does.

### Navigation

- On the Music screen, Left on the tab row at Discover (tab 0) resets the router stack to Home (Movies and TV) through `nav.js`. Left inside Discover rows is unchanged.

## Testing Decisions

- A good test drives the public interface and checks what the user sees or what goes to the server: key actions in, session state, button labels, CSS classes and requests out. It does not check private state. Expected values come from the scope and the fixtures, not from the code's own sums.
- Mock only the system boundaries: `fetch`, the audio player, the clock and the store. Use the fake DOM in `test/fake-dom.mjs`.
- Seams, highest first:
  1. **Key dispatch.** `router.init` with the music handler as the before-screen hook, then key actions through the router. Tests: each media key with music playing, paused and stopped; a screen that takes Play for a video tile; a top screen flagged as the video player. Prior art: the router tests, the music keys tests, `video-stops-music`.
  2. **Music session public interface.** `createMusicSession` with fake fetch and audio. Tests: `isSource` before the queue returns, while playing, paused and after stop; `currentAlbumKey` across a track change to another album; cancel of a waiting play; Stop keeps the stored queue. Prior art: the music session tests.
  3. **Screens through the fake DOM.** Album, artist, Music tab, playlist and now-playing screens. Tests: Play shows Pause on the press and stays on the screen; the note mark on the playing album's tile; Similar albums focus moves and scroll; the artist grid scrolls; Left on Discover opens Home; bio paragraphs; Up next column positions. Prior art: `album-screen`, `album-similar`, `artist-screen`, `music-screen`, `now-playing`, `playlist-screen`, `nav-music`, `album-about`, `artist-about` tests.
  4. **Presentation through the registry.** Music items have no badge; video items keep the ✓. Prior art: the present tests.
- Bug fixes (Up next columns, artist grid scroll) start with a test that fails because of the bug.
- Layout and tile work (note mark, ✓ removal, Similar albums grid, About this album room, artist grid scroll) records a TV `__bench` before and after on the dev TV. Key and session work skips it.

## Out of Scope

- The ✓ and unwatched counts on video tiles.
- A Play-state link from an album to its artist page (the artist Play matches only an artist source).
- The note mark on playlist, station or artist tiles.
- Text smaller than 28 px.
- Changes to now-playing other than the Up next columns and its Play/Pause agreeing with the shared state.
- New media-key behaviour in the video player.

## Further Notes

- The scope's open questions are answered: Play state covers every source kind but matches only the same source; About this album stays at 28 px; "Home" is the main Home (Movies and TV); the ✓ goes from music tiles only.
- Bios use a single `\n` between paragraphs (Smashing Pumpkins 12, Black Sabbath 11, Chelsea Wolfe 8).
- Tickets: one per scope item; items 2 and 3 may share one ticket if they share code.
