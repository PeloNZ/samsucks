# Music: artist page and album page

Status: ready-for-agent
Date: 2026-11-30
Brief: `project/music/artist-page-brief.md`
Data: `project/music/artist-metadata.md`, `project/music/collab-artists-research.md`
Rules: `project/music/samsung-tv-design-rules.md`, `project/music/ux-research.md`, CLAUDE.md performance rules

## Problem Statement

The artist page shows a photo, Play all and one row of albums. From the sofa the user cannot see what to play first, cannot tell albums from singles, live records and compilations, and cannot read who the artist is or find similar artists. A discography of 100 albums is one long row. The album page shows only the tracks: no review, label, rating or tags, no way to reach the artist's other albums without Back, and no way to reach a guest artist named in a track credit.

## Solution

The artist page gets a compact hero (photo, name, facts, Play, Shuffle, Radio) and a row of tabs: Popular, one tab per album type (Albums, Singles and EPs, Live, Compilations, Other), Similar and About. Each tab shows only when it has content. Focus opens on Play. The page shows its shell at once and fills each part when its call returns.

The album page gets a strip of the artist's albums at the top (oldest first; Left and Right change the album at once), the track list with focus on track 1, and About this album (review, critic rating, label, release date, styles and moods) beside the tracks. A track whose credit differs from the album artist shows the credit and an "Artists ›" button that opens a Go to artist list.

## User Stories

### Artist page: hero and actions

1. As a listener, I want the artist page to open with focus on Play, so that one OK plays the artist.
2. As a listener, I want a Shuffle button next to Play, so that I can hear the artist in random order.
3. As a listener, I want a Radio button when the artist has a station, so that I can hear the artist and similar artists without end.
4. As a listener, I want no Radio button when the artist has no station, so that I never press a button that does nothing.
5. As a listener, I want the artist's name and photo at once when the page opens, so that I know the press worked.
6. As a listener, I want the artist's genre and country under the name when the server has them, so that I know who this is at a glance.
7. As a listener, I want the page background in the artist's art colours, so that each artist page looks its own.
8. As a listener, I want Up from the hero to reach the chip, so that I can open now-playing from the artist page as from every music page.
9. As a listener, I want Back to return to the previous screen from any point on the page, so that I never press Back twice to leave.
10. As a listener, I want a loading indicator in each part that takes 100 ms or more, so that I know more content is coming.
11. As a listener, I want each part to fade in when its data arrives, so that the page does not jump.

### Artist page: tabs

12. As a listener, I want a row of tabs under the hero, so that each kind of content is one press away.
13. As a listener, I want Down from the hero buttons to reach the tabs and Down from a tab to reach its content, so that the focus order is the screen order.
14. As a listener, I want Left and Right on the tab row to change the tab at once, so that I can scan the artist quickly.
15. As a listener, I want no wrap at either end of the tab row or of any list, so that I always know where I am.
16. As a listener, I want a tab hidden when it has no content, so that I never open an empty tab.
17. As a listener, I want the focus order to stay correct when tabs or buttons are hidden, so that an artist with less data is not harder to use.

### Popular tab

18. As a listener, I want the Popular tab to list the artist's popular tracks, one row per song, so that I can play the songs most people play.
19. As a listener, I want each track row on one line with the title on the left and the album and year on the right, so that I can read it from 3 m.
20. As a listener, I want a long album name cut with an ellipsis, so that the row stays one line.
21. As a listener, I want OK on a track row to play that track, so that Down, Down, OK from the page start plays the top track.
22. As a listener, I want a Most played list after Popular, with the play count on each row, so that I can return to what I play most.
23. As a listener, I want each song once in Most played, so that one song on four albums does not fill the list.
24. As a listener, I want the latest release as a card after the lists, so that I see new music from the artist.
25. As a listener, I want Most played first when the artist has no popular tracks, so that an unmatched artist still gets a useful first tab.
26. As a listener, I want the Popular tab hidden when there are no popular tracks, no plays and no latest release, so that the page does not show an empty tab.

### Album type tabs

27. As a listener, I want the artist's albums split into Albums, Singles and EPs, Live, Compilations and Other, so that I can find the studio records in a large discography.
28. As a listener, I want an album with no format under Albums, so that unmatched albums do not vanish.
29. As a listener, I want each album type as a grid of square tiles that scrolls, so that 48 albums never form one long row.
30. As a listener, I want OK on an album tile to open the album page, so that I can see its tracks.
31. As a listener, I want an album type tab hidden when the artist has no albums of that type, so that I see only real groups.

### Similar tab

32. As a listener, I want similar artists that are in my library as tiles, so that I can open them.
33. As a listener, I want names of similar artists that are not in my library as plain text under the tiles, so that I learn about them without a dead link.
34. As a listener, I want the Similar tab hidden when the server gives no similar artists of either kind, so that AGONICA does not show an empty tab.

### About tab

35. As a listener, I want the artist's bio in one box, cut with an ellipsis to fit the screen, so that I can start reading without opening anything.
36. As a listener, I want OK on the bio to open a panel with the full text, so that I can read a 13 000-character bio.
37. As a listener, I want Up and Down to scroll the panel and OK or Back to close it, so that I read it with the remote only.
38. As a listener, I want the artist's styles and moods as chips, so that I can see the sound of the artist.
39. As a listener, I want OK on a style or mood chip to open my music library filtered by that tag, so that I can find more music like it.
40. As a listener, I want the About tab hidden when there is no bio and no tags, so that an unmatched artist has no empty tab.

### Artist page: states

41. As a listener with an unmatched artist (AGONICA), I want the page to show the name, art colours, Play, the albums and Most played, so that the page still looks intended.
42. As a listener with a large discography (Black Sabbath, 100 albums), I want the albums split by type with no 100-tile row, so that the page stays fast and readable.
43. As a listener on a 2018 TV, I want the page to move with no stutter, so that it feels as fast as the rest of the app.

### Album page: strip and tracks

44. As a listener, I want the album page to open with focus on track 1, so that OK plays the first track.
45. As a listener, I want a strip of the artist's albums at the top, oldest first, so that I can see where this album sits in the discography.
46. As a listener, I want Left and Right on the strip to change the album at once, so that I can step through the discography without Back.
47. As a listener, I want each copy of a duplicate album in the strip, so that I can reach every copy in my library.
48. As a listener, I want Play and Shuffle for the album, so that I can play the whole album.
49. As a listener, I want track numbers as the server gives them, gaps included, so that the numbers match the record.

### Album page: Similar albums

50a. As a listener, I want similar albums by other artists beside the tracks, so that I find new records like this one.
50b. As a listener, I want at most 2 albums per other artist, ranked by styles shared, so that one artist does not fill the list.
50c. As a listener, I want Similar albums hidden when the album has no styles, so that unmatched albums show no empty box.

### Album page: About this album

50. As a listener, I want the review, critic rating, label and release date beside the tracks, so that I learn about the record while I listen.
51. As a listener, I want the review cut with an ellipsis and opened in a full-text panel on OK, as the artist bio is, so that both pages work the same way.
52. As a listener, I want the album's styles and moods as chips that open the filtered library, so that I can find similar records.
53. As a listener, I want About this album hidden for an unmatched album, so that 10 of 15 Smashing Pumpkins albums show no empty box.

### Collaborations

54. As a listener, I want a track's credit shown right-aligned on the track row when it differs from the album artist, so that I can see guests.
55. As a listener, I want no credit shown when it matches the album artist without case, extra spaces or a leading "The", so that "The Smashing Pumpkins" on a Smashing Pumpkins album adds no noise.
56. As a listener, I want an "Artists ›" button at the end of a row with a credit, reached with Right, so that the artists are 2 presses away and OK on the row still plays the track.
57. As a listener, I want the Go to artist list to show the album artist first, then each name in the credit, so that I can open any artist on the track.
58. As a listener, I want a credit that is itself a library artist ("DIO feat Deep Purple") to link as one name, so that existing artist items still open.
59. As a listener, I want a credit split on "feat", "ft.", "featuring", "with", "vs", "&", ",", "/" and ";" when it is not one library artist, so that each guest links on its own.
60. As a listener, I want names not in my library dimmed, not focusable and marked "not in your library", so that I never press a dead link.
61. As a listener, I want OK on a name to open that artist's page and Back to close the list, so that the list works as every other panel.
62. As a listener, I want titles such as "Free To Die (Feat. Filter)" shown as the server gives them, so that the app does not guess artists from titles.

## Implementation Decisions

### Layout and focus

- Artist page layout is T1: hero, tab row, tab content. Focus opens on Play. Focus zones, top to bottom: hero buttons, tabs, tab content. Up from the hero returns false so the router gives the chip focus (current behaviour).
- Arrows move to the nearest item in that direction. No diagonal jumps. No wrap.
- Back leaves the screen from any zone. It does not first scroll to the top. Record this product choice in the ticket.
- The bio and review panels are an overlay on the screen. While open they take all keys: Up and Down scroll, OK and Back close.
- The Go to artist list is an overlay of the same kind. Dimmed names are skipped by focus.
- The album page layout is L3: album strip at top; Play and Shuffle; tracks on the left; a right column with About this album (review box, rating, label, date, style and mood chips) and Similar albums.
- Album page focus map. Focus opens on track 1. Up from track 1 goes to Play and Shuffle; Up from them goes to the strip; Up from the strip returns false (chip). Right from a track row with a credit goes to its "Artists ›" button. Right from a row with no credit, or from "Artists ›", goes to the first item of the right column. Up and Down move through the right column (review box, chips, similar album tiles). Left from the right column returns to the focused track row. Down from Play and Shuffle goes to track 1.
- A strip move replaces the album in place: it reloads tracks, About and Similar albums for the new album without a new screen on the stack. With fast presses the last album wins: answers for an album that is no longer shown are dropped.
- The playlist page shares the track page with the album page. The strip, About, Similar albums and credit rules apply to the album page only. The playlist page keeps its current behaviour, and its tests must still pass.

### Data (server module)

New `Server` methods, all read-only GETs, each returning plain item arrays:

- Artist detail with `includeStations=1` (the current `metadata` call passes `includeOnDeck` and `includeExtras`; the artist page needs its own call or a params option). Reads `title`, `thumb`, `art`, `UltraBlurColors`, `Genre`, `Country`, `Style`, `Mood`, `Similar`, `summary`, `Stations.Metadata[0]`.
- Popular tracks: `/library/sections/{id}/all?type=10&artist.id={a}&sort=ratingCount:desc&group=title&ratingCount>=1`, first page of about 20. Do not use the hub inline items.
- Most played: `/library/sections/{id}/all?type=10&artist.id={a}&sort=viewCount:desc&viewCount>=1`, page of about 100, no `group`; the client keeps the first track of each title.
- Albums: `/library/sections/{id}/all?type=9&artist.id={a}` once, plus one call per format and subformat id to type them. Tag ids come from `/library/sections/{id}/format?type=9` and `/subformat?type=9` (ids differ per server: read them, never hard-code).
- Similar in library: `/library/metadata/{a}/similar`.
- Album detail: `summary`, `rating`, `studio`, `originallyAvailableAt`, `Style`, `Mood`.
- Similar albums: one `/library/sections/{id}/all?type=9&style={id}` call per album style, cached by style id for the session. Keep other artists only, rank by styles shared, at most 2 albums per artist. (`/library/metadata/{album}/similar` returns 404.)
- Library artist lookup by name, for Go to artist (see Further Notes).

### Album type rules

- Tabs, in order: Albums, Singles and EPs, Live, Compilations, Other.
- Subformat wins over format: an album with subformat Live goes under Live; Compilation under Compilations; Demo, Soundtrack and Remix under Other.
- Format Single or EP, with no subformat, goes under Singles and EPs.
- Format Album, or no format at all, goes under Albums.
- Each album sits in exactly one tab.

### Popular tab rules

- The tab has no heading; the tab name is the heading. Each list inside has a small label (Popular, Most played).
- Order: Popular tracks, Most played, latest release card.
- Latest release: the newest album of any type by `originallyAvailableAt`, then `year`, from the albums call. OK opens its album page.
- No popular tracks: Most played first.
- Track row: one line, 84 px high. Title left; album and year right-aligned; album cut with an ellipsis. No track number, popularity bar or duration. Most played rows show the play count.
- OK on a track row plays that track through `playMusic` with the track as the start item.

### Tab visibility

- Album type tab: hidden when it has no albums.
- Similar: hidden when there are no library similar artists and no `Similar[]` names.
- About: hidden when there is no bio and no styles or moods.
- Radio button: hidden when the detail has no station.

### Radio

- Play the station key with `POST /playQueues` as a station through the music session, as Discover stations do.

### Tag chips

- A style or mood chip opens the library of the same item type (artist chip: Artists library; album chip: Albums library) with that one `style` or `mood` value filter, through a nav route. Screens do not import other screens (ADR 0006).
- The chip's filter is a view that is not saved: the saved Library view for that library does not change.

### Collaborations

- Name compare: lower case, collapse spaces, trim, drop a leading "the ".
- Credit shown when `originalTitle` is present and differs from the album artist by that compare (today's album page compares with plain inequality; this replaces it).
- Credit split: first try the whole credit as one library artist. Else split on " feat ", " feat. ", " ft. ", " featuring ", " with ", " vs ", " & ", ", ", " / ", "; " (case-insensitive). A comma inside a name splits wrongly; accept it.
- Go to artist list: album artist first, then each credit name, without duplicates by the name compare.
- Do not parse `title` for artists.

### Performance

- Animate only `transform` and `opacity`. Each scrolling list moves one track with `transform`.
- Album grids and similar tiles use the pooled grid and row. Track lists use the tile pool as the album page does. No DOM creation while scrolling.
- Images at the exact on-screen size. Load only the visible tab's images.
- No CSS grid and no `gap`: flex with margins.
- Background: `useAmbience` with `UltraBlurColors` (the 2×2 WebGL texture). No full-screen gradient.
- Layout keeps out of the outer 5% (96 px left and right, 54 px top and bottom). Body text at least 28 px.

### Glossary

Add to `GLOSSARY.md`: **Artist page**, **Album strip**, **Credit** (the track's `originalTitle`), **Go to artist list**. Update **Album page** to the new layout.

## Testing Decisions

- A good test drives a screen through `onKey` or `inject` and asserts what the user sees (text, focus class, hidden parts) and which Plex calls went out. It does not reach into screen internals. A layout refactor that keeps behaviour must not break a test.
- One seam: the screen. Tests build `ArtistScreen` and `AlbumScreen` with Plex faked at `fetch` (the system boundary) and the fake DOM. Credit splitting, name compare, album typing and tab hiding are tested through what the screens show. No direct tests of helper modules.
- Fixtures: trim real responses from the user's server for the four test artists (Smashing Pumpkins 30087, Black Sabbath 25444, Chelsea Wolfe 26788, AGONICA 21776) and the credits in the brief (DIO "Country Girl", Health "Free To Die", "Puscifier Feat. …"). Store them under `test/fixtures/music/`. Expected values come from the brief and these fixtures, not from the code.
- The current artist and album screen tests assert the old pages (the "Play all" label, one `/children` call, the albums row, focus opening on the album buttons). Change them to the new behaviour; the spec replaces those pages. Keep the parts that still hold (photo size, Up to the chip, the play queue URI).
- Prior art: `test/artist-screen.test.mjs`, `test/album-screen.test.mjs`, `test/playlist-screen.test.mjs` (fake `fetch`, `installFakeDom`, `router` and `inject`), `test/nav-music.test.mjs` for route checks.
- Cases to cover, at least: focus opens on Play; Down, Down, OK plays the top popular track; hidden Radio and Similar for Chelsea Wolfe with the focus order intact; AGONICA shows no bio, tags, popular or similar, and shows albums and Most played first; Black Sabbath albums land in the right tabs, an album with no format in Albums; Most played shows each title once with its count; bio panel opens, scrolls, closes on OK and on Back; style chip opens the filtered library; album page opens on track 1; Left and Right on the strip change the album and its tracks; About hidden for an unmatched album; credit shown and hidden by the name compare; "Artists ›" by Right; Go to artist list order, whole-credit match, split names, dimmed names skipped by focus; similar albums ranked by shared styles, 2 per artist, hidden with no styles; fast strip moves show only the last album; the playlist page unchanged.
- Run `./scripts/dev.sh ./scripts/check.sh` (lint, format, Chromium 56 syntax, unit tests). Measure the artist page tab scroll and album grid scroll on the TV with `__bench` before and after.

## Out of Scope

- "Appears on" on the artist page (needs a track search call that is not yet tested).
- Music videos (the hub is empty on this server).
- Sonically similar (`/nearest` returns 403 without Plex Pass).
- A second album artist for albums such as "Sing Songs Together..." (PMS does not return it; fix the tags).
- Removing duplicate albums.
- Album sort preference (`albumSort`).

## Further Notes

- Go to artist finds a library artist with `/library/sections/{id}/all?type=8&title={name}` (ticket 01). `title` matches a substring without case ("Sabbath" gives 5 artists), so the client applies the name compare to the results. Send the name with a leading "The " removed: "The Smashing Pumpkins" finds nothing, because the library name is "Smashing Pumpkins".
- Album typing needs every format and subformat call before the album tabs draw. Run them in parallel after the tag-id calls. The tab row shows Popular, Similar and About first and adds the album tabs when typing completes. Not measured on the TV.
- An artist's style id filters the Artists library (`type=8&style=48476` gives 98 artists), and tag ids are shared between the artist and album item types: all 125 style names in both lists have the same id (ticket 01).
- Chelsea Wolfe has no library similar artists but 30 `Similar[]` names, so her Similar tab shows names only. AGONICA has no `UltraBlurColors` on the artist, but its album has them; the artist page uses the first album's `UltraBlurColors` when the artist has none (ticket 01, `project/music/probe.md`).
- "Unmatched" means the item `guid` starts with `local://`. 10 of 15 Smashing Pumpkins albums are unmatched. Adore Demos II (30263) is matched but has only one mood and the label "[no label]": its About this album shows them as the server gives them.
- The style calls for Similar albums take the first page of 100 albums per style (totals reach 542); ranking uses those pages only. List items carry no `Style`: count styles shared by the number of style calls an album appears in.
- "Most played" stays the section name when it comes first for an unmatched artist.
- Plexamp 4.7 and 4.8 show the same credit line and Go To Artist menu (`collab-artists-research.md`).
