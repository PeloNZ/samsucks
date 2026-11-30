# Music: artist page design brief

Written on 2026-11-30. Data facts come from `project/music/artist-metadata.md` (live calls on the user's server). TV rules come from `project/music/samsung-tv-design-rules.md` and `project/music/ux-research.md`. Layout concepts are in the artifact "Artist Page Concepts".

## Goal

Turn the artist page from "photo, Play all, one album row" (`app/js/screens/artist.js`) into a page that answers three questions from the sofa:

1. What should I play from this artist now? (Play, Shuffle, Radio, popular tracks)
2. What did they release? (albums split by type)
3. Who is this, and what is next? (bio, styles, moods, similar artists)

## User and device

- 3 m from the screen, remote only: four arrows, Enter, Back and Play/Pause. The Smart Remote has no other playback key (`samsung-tv-design-rules.md` 4).
- 2018 TV, Chromium 56, slow CPU. The CLAUDE.md performance rules apply.
- A 1920×1080 canvas.

## Content inventory

The calls are as `artist-metadata.md` gives them. "Empty" means the server gave nothing for that artist; the page hides the section and does not show an empty box.

| Section | Call and field | Empty when | Seen on the server |
|---|---|---|---|
| Name, photo, art colours | detail: `title`, `thumb`, `art`, `UltraBlurColors` | never | all 4 test artists |
| Play, Shuffle | `playMusic({ kind: 'artist' })` in `nav.js` | never | — |
| Radio | detail `includeStations=1`: `Stations.Metadata[0]`; play with `POST /playQueues` | artist has no station | Chelsea Wolfe, AGONICA: none |
| Genre, country | detail: `Genre[]`, `Country[]` | unmatched artist | AGONICA: none |
| Styles | detail: `Style[]` (unofficial) | unmatched artist | Smashing Pumpkins 4, AGONICA 0 |
| Moods | detail: `Mood[]` (unofficial) | unmatched artist | 10 for each matched artist |
| Bio | detail: `summary` | unmatched artist | Black Sabbath 13 690 chars; AGONICA empty |
| Popular tracks | `/library/sections/{id}/all?type=10&artist.id={a}&sort=ratingCount:desc&group=title&ratingCount>=1` | no matched album | AGONICA: 0 |
| Most played | `/library/sections/{id}/all?type=10&artist.id={a}&sort=viewCount:desc&viewCount>=1`, drop repeated titles on the client | never played | Smashing Pumpkins top 9 plays |
| Albums by type | `/all?type=9&artist.id={a}` plus `format=` and `subformat=` filters | — | Black Sabbath 100 albums: Album 48, Single 14, Compilation 17, Live 14… |
| Album facts | list row: `year`, `rating`, `studio`; detail: `summary` (review) | unmatched album | 10 of 15 Smashing Pumpkins albums have no format |
| Similar artists | `/library/metadata/{a}/similar` (at most 10) or `includeRelated=1` (5) | no `Similar` tags in the library | Chelsea Wolfe, AGONICA: none |
| Similar names not in library | detail: `Similar[]` (30 names) | unmatched artist | Can show as text only; nothing to open |
| Music videos | hub `music.videos.popular.new` | no local videos | empty on this server |
| Sonically similar | `/nearest` | no Plex Pass | 403 on this server: leave out |

## Rules for every concept

From `samsung-tv-design-rules.md` sections 2 and 3 and `ux-research.md` summary items 8 and 9:

- One visible focus. Arrows move it to the nearest item in that direction. No diagonal jumps, no wrap at list ends.
- Up from the top zone goes to the chip (`ui/chip.js`), as today.
- Back returns to the previous screen. A focus that has moved down the page does not first scroll back to the top (product choice; record it in the ticket).
- Keep content out of the outer 5% of each edge (96 px left and right, 54 px top and bottom). Body text at least 28 px.
- A loading indicator for any load of 100 ms or more. Show the page shell first, then fill each section when its call returns.

From the CLAUDE.md performance rules:

- Animate only `transform` and `opacity`. Scroll the page by moving one track with `transform`.
- Rows reuse pooled tiles (`ui/row.js`, `ui/grid.js`). Do not create DOM nodes while scrolling.
- Request images at the exact on-screen size. Count the images that load on first paint; fewer is faster.
- No CSS grid and no `gap` on flex layouts: Chromium 56 has neither. The mockups use them; the real build uses flex with margins.
- No full-screen gradients that repaint. A blurred background is the 2×2 WebGL texture from `ui/backdrop.js`, fed by `UltraBlurColors`.

## States to design

| State | Example artist | What the page must do |
|---|---|---|
| Matched, everything present | Smashing Pumpkins | All sections |
| Large discography | Black Sabbath (100 albums) | Split by type; a row per type, or a filter; no 100-tile row |
| No radio, no similar | Chelsea Wolfe | Hide the Radio button and the Similar section; focus order still works |
| Unmatched | AGONICA | No bio, tags, popular or similar. The page must still look intended: name, art colours, Play, albums, most played |
| Loading | any | Shell with name and Play at once; sections fade in |

## First concepts (reviewed; C chosen, the rest removed from the artifact)

- **A. Hero and shelves.** A Plexamp and Spotify pattern. A hero with actions, then one row per section.
- **B. Split panel.** Identity and actions stay fixed on the left. Content scrolls on the right.
- **C. Tabs (chosen).** A compact hero and four tabs: Popular, Discography, Similar, About.
- **D. Editorial.** Bio first in large type, tags as chips, and the discography as a timeline by year.
- **E. Compact.** Dense lists and few images, for the lowest TV cost.

## Decisions (2026-11-30)

1. **Layout T1, tabs.** A compact hero (photo, name, facts, Play, Shuffle, Radio), then the tabs Popular, one tab per album type (Albums, Singles and EPs, Live, Compilations, Other, as in T2), Similar and About. There is no Discography tab and no filter chips. Hide a tab with no content: an album type with no albums; Similar when there are no similar artists at all; About when there is no bio and no tags. Focus opens on Play.
2. **Popular tab.** It has no heading; the tab name is the heading. Popular tracks first, then Most played, then the latest release card. A track row is one line at 84 px: the title on the left, then the album and year right-aligned on the same line. The album name is cut with an ellipsis when it is too long. Rows show no track number, no popularity bar and no duration. Most played rows keep the play count. An artist with no popular tracks shows Most played first.
3. **Style and mood chips** open the library filtered by that tag (`features/music.js` `valueFilter('style')`, `valueFilter('mood')`).
4. **Similar tab.** Similar artists in the library are tiles that open the artist. Names from `Similar[]` that are not in the library show as plain text under them.
5. **Bio.** The About tab holds the whole bio in one focusable box, cut with an ellipsis to fit the screen. OK opens a panel with the full text. Up and Down scroll it; OK or Back closes it.
6. **Albums with no format** go under Albums.
7. **Album page.** It also shows About this album: the review (`summary`), critic `rating`, label (`studio`), `originallyAvailableAt`, `Style[]` and `Mood[]` from the album detail call. The review uses the same ellipsis-and-panel pattern as the artist bio. Hide the section for an unmatched album; it has none of these fields.

## Tab variations (artifact, artist screen)

Goal: the fewest presses to a track. The artifact counts presses and shows the count when a track plays.

| Variation | Focus on open | Notes |
|---|---|---|
| T1. Tabs | Play button | The first agreed layout. Down, Down, OK plays the top track. Discography filters by type with chips. |
| T2. Tracks first | top popular track | OK plays the top track. Each album type is its own tab, so there are no filter chips. |
| T3. Side tabs | top popular track | Tabs in a left rail. Left from anywhere reaches the rail. 10 tracks fit with no scroll. |
| T4. Albums with track preview | top popular track | The Albums tab is a list. The focused album shows its tracks beside it, so Right and OK play an album track without opening the album page. One `/children` call per album focus; debounce it. |

## Album page

Data, from live calls on 2026-11-30:

| Section | Source | Empty when |
|---|---|---|
| Title, artist, year, label, critic rating | album detail: `title`, `parentTitle`, `originallyAvailableAt`, `studio`, `rating` | label and rating: unmatched album |
| Tracks | `/library/metadata/{album}/children`: `index`, `parentIndex` (disc), `duration`, `originalTitle` (track artist) | never |
| About this album | detail `summary` (the review) | unmatched album |
| Tags | detail `Style[]`, `Mood[]`, `Format[]`, `Subformat[]`. List rows do not carry them. | unmatched album |
| Previous and next album | the artist's albums (`/all?type=9&artist.id=`) sorted by year, then title | first or last album |
| Similar albums | The server has no call for this: `/library/metadata/{album}/similar` returns 404, and album related hubs are empty. The app builds it: one `/all?type=9&style={id}` call per album style (cache by style id), other artists only, ranked by styles shared, at most 2 albums per artist. | album has no styles |

Concepts in the artifact (album screen). All three open with focus on track 1, so OK plays it.

- **L1. Cover and tracks.** Cover, facts and Play on the left. Tracks on the right, then About this album, Tags, Similar albums, and More by the artist (Previous and Next).
- **L2. Album tabs.** The artist-page pattern: a compact header with Previous and Next buttons, then the tabs Tracks, About and Similar.
- **L3. Album strip.** The artist's albums in a strip at the top, oldest first. Left and Right change the album at once. The review, tags and similar albums sit beside the tracks.

Data facts seen while building it:

- Unmatched albums have no review, tags or similar albums: 10 of 15 for Smashing Pumpkins.
- The library has duplicate albums: two Zeitgeist, and three Master of Reality. The strip and Previous and Next show each copy.
- Some albums have gaps in track numbers (Zeitgeist 2007: 1, 2, 3, 6…). Show `index` as the server gives it.

## Open questions

1. Popular tracks come only from matched albums. "Most played" is the title of the first list for an unmatched artist.
2. The artist page uses tab variation T1 (focus opens on Play). The album page uses **L3, the album strip** (chosen 2026-11-30).
3. The album strip and Previous and Next show every copy of a duplicate album.

The spec is `project/music-artist-album/spec.md`.

## Collaborations: what this server gives (live, 2026-11-30)

| Case | Example | What PMS returns |
|---|---|---|
| Album by two artists | Chelsea Wolfe, "Sing Songs Together..." (album 26840) | Album artist (`parentTitle`) is Chelsea Wolfe only. No field on the album or its tracks names the other artist. |
| Guest in the track title | Health, "Free To Die (Feat. Filter)" on Rat Wars Ultra Edition (track 21686); Massive Attack, "Pray For Rain feat. Tunde Adebimpe" | The guest is only in `title`. No `originalTitle`. Filter is not an artist in the library. |
| Guest in the track artist | DIO, "Country Girl": `originalTitle` "Ronnie James Dio feat Black Sabbath"; Various Artists, "Rev 22-20": `originalTitle` "Puscifier Feat. Maynard James, Keenan & Danny Lohner" | `originalTitle` holds the whole credit as one string. PMS does not split it into artist items. |

So a guest is never its own artist item on this server, and "Appears on" for the guest's page has no PMS source. How other apps handle this: `project/music/collab-artists-research.md`.

The library also holds artist items whose name is a whole credit, such as "DIO feat Deep Purple" and "DIO feat Yngwie Malmsteen". Some credits differ from the album artist only by "The" (Smashing Pumpkins: "The Smashing Pumpkins").

## Collaborations: decisions (2026-11-30)

1. **Track credit.** A track row on the album page shows `originalTitle` right-aligned on the same line as the title, only when it differs from the album artist. Compare names without case, extra spaces or a leading "The". Plexamp 4.7 hides the same line in the same case.
2. **Artists button.** A row with a credit ends with an "Artists ›" button. Right from the row focuses it, and OK opens "Go to artist". OK on the row itself still plays the track: 1 press to play, 2 presses to the artists.
3. **Go to artist.** The list shows the album artist first, then each name from the credit. A name links when it matches a library artist (same comparison as rule 1). A name that is not in the library shows dimmed, cannot get focus, and says "not in your library". OK opens that artist's page; Back closes the list. Plexamp 4.8 has a "Go To Artist" menu of the same kind.
4. **Splitting a credit.** First try the whole credit as one name, because the library has artists such as "DIO feat Deep Purple". If that fails, split on " feat ", " feat. ", " ft. ", " featuring ", " with ", " vs ", " & ", ", ", " / " and "; ". A comma inside a name splits it wrongly ("Puscifier Feat. Maynard James, Keenan & Danny Lohner"); accept that, because the tag itself is wrong.
5. **"feat." in titles.** Show the title as the server gives it. Do not parse titles for artists ("Free To Die (Feat. Filter)").
6. **Album by two artists** ("Sing Songs Together..."). The client cannot show the second artist, because PMS does not return it. Fix the files' tags and refresh the album in Plex.
7. **"Appears on" on the artist page.** Later. The only route found is a track search for the artist's name, keeping tracks on other artists' albums. It misses guests named only in titles. Test the search call first, and hide the row when it is empty.
