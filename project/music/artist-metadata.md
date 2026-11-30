# Music: artist page metadata from Plex Media Server

Goal: list every piece of artist-page data that PMS gives a music client, where it comes from and how to fetch it. Target: a Plexamp-like artist page (bio, styles, moods, similar artists, popular tracks, most played, albums by type, music videos, radio).

Sources: the plex-api skill spec (`op.mjs`, operation ids below, spec 1.2.3) and its guides; live GET calls to the user's server (PMS 1.43.5, no Plex Pass, Music section 5) on 2026-11-30. "live: <path>" marks a live response. A field or endpoint that `op.mjs` does not print is marked **unofficial (seen in live response)**.

Artists checked: Smashing Pumpkins (30087), Black Sabbath (25444), Chelsea Wolfe (26788), all matched to Plex (`guid` `plex://artist/...`), and AGONICA (21776), unmatched (`guid` `local://21776`).

## Short answer

- Three calls build most of the page: `GET /library/metadata/{artist}?includeStations=1&includeRelated=1` (bio, tags, art, play counts, radio, Similar Artists in the library), `GET /hubs/metadata/{artist}?count=50` (all albums, Music Videos) and `GET /library/sections/{id}/all?type=10&artist.id={artist}&sort=ratingCount:desc&group=title&ratingCount>=1` (popular tracks, one per title). Most Played needs one more `/all` call (see "Popular and Most Played"). The popular and Most Played hubs' own items repeat one song across albums.
- Albums by type (album, EP, single; compilation, live, demo, soundtrack, remix) come from the `format` and `subformat` filters on `/library/sections/{id}/all`. List rows carry no `Format` or `Subformat`; only the album detail call does.
- Bio, styles, moods, similar tags, label, critic rating and `ratingCount` exist only for items matched to Plex. Unmatched (`local://`) artists and albums have none of them. This server has many unmatched albums, so popular-track lists change with the query.
- Sonic calls (`/nearest`) return 403 on this server. The server has no Plex Pass. That the 403 follows from the missing Pass is not verified. Music videos and extras exist as endpoints but are empty here.
- Not found in PMS: "Appears on", concerts, top tracks in a genre. See "Plexamp shows, PMS does not expose".

## Artist metadata items

Detail call: `GET /library/metadata/{artist}` (`libraryMetadataGetSlash`). Example values are from Smashing Pumpkins unless named.

| Item | Endpoint and params | Field or hub | Original source | Status | Example (live) |
|---|---|---|---|---|---|
| Name | detail | `title` | file tags or Plex agent | official | `Smashing Pumpkins` |
| Bio | detail | `summary` | Plex agent; upstream source not verified | official (`summary`: "artist biography") | 1 text block, starts "Alt-rock icons the Smashing Pumpkins…"; Black Sabbath 13 690 chars; empty for unmatched AGONICA |
| Genre | detail | `Genre[]` (`tag`, `id`, `filter`) | Plex agent | official | `Pop/Rock` |
| Country | detail | `Country[]` | Plex agent | official | `United States of America` |
| Styles | detail | `Style[]` | Plex agent | unofficial (seen in live response) | 4: `Alternative/Indie Rock`, `Alternative Pop/Rock`, `Grunge`, `Indie Rock` |
| Moods | detail | `Mood[]` | Plex agent | unofficial (seen in live response) | 10: `Melancholy`, `Plaintive`, `Angst-Ridden`, `Melodic`… |
| Similar artist tags | detail | `Similar[]` (tag, `filter` `similar={id}`) | Plex agent; names include artists not in the library | unofficial (seen in live response) | 30: `Zwan`, `Billy Corgan`, `Stone Temple Pilots`… |
| Similar artists in library | `GET /library/metadata/{artist}/similar` (`libraryMetadataGetSimilar`, `count`) | `Metadata[]` (full artist items with `summary`) | server match of `Similar` tags to library artists (inferred) | official | 10: Stone Temple Pilots, Pearl Jam, Soundgarden, Alice in Chains, Silverchair, Nirvana, Foo Fighters, Live, Weezer, Radiohead. `count=5` gives 5; `count=50` and no `count` give 10, not the spec default 200. Unmatched AGONICA: 0 |
| Similar Artists hub | `GET /hubs/metadata/{artist}/related` (`hubsGetMetadataMetadataRelated`) or `GET /library/metadata/{artist}/related` (`libraryMetadataGetRelated`) or detail `includeRelated=1` | hub `artist.similar`, "Similar Artists", style `shelf`, `key` `/library/metadata/{artist}/similar?count=50` | same as above | official endpoints | 6 items, `more` true. Chelsea Wolfe: no hub at all |
| MusicBrainz id | detail | `Guid[]` `mbid://…` | MusicBrainz | official (`Guid`) | `mbid://ba0d6274-db14-4ef5-b28d-657ebde1a396` |
| Plex id | detail | `guid` | Plex metadata service | unofficial (seen in live response; the schema lists only `Guid[]`) | `plex://artist/5d07bc02403c6402904aa1c0`; unmatched: `local://21776` |
| Poster, background | detail | `thumb`, `art`, `Image[]` (`coverPoster`, `background`) | agent or local files | official | `/library/metadata/30087/thumb/1795836640` |
| Blur colours | detail | `UltraBlurColors` {`topLeft`,`topRight`,`bottomRight`,`bottomLeft`} | server image analysis; the spec has a separate service, `GET /services/ultrablur/colors` (`ultraBlurGetColors`) | field unofficial (seen in live response) | `072b60`, `102f6d`, `2b255b`, `15337d` |
| Plays | detail | `viewCount`, `lastViewedAt` | local play history | official | 255; epoch seconds |
| Skips | detail | `skipCount` | local play history | unofficial (seen in live response) | 3 |
| Added, updated | detail | `addedAt`, `updatedAt` | local | official | epoch seconds |
| Album sort pref | detail `includePreferences=1` | `Preferences.Setting[]` id `albumSort` | per-artist setting | unofficial (seen in live response) | `-1` Library default, `0` Newest first, `1` Oldest first, `2` By name |
| Artist radio | detail `includeStations=1` | `Stations.Metadata[]`: `type` `playlist`, `radio` `"1"`, `key` `/library/metadata/{artist}/station/{uuid}?type=10` | server | unofficial (seen in live response) | "Smashing Pumpkins Radio". Black Sabbath has one. Chelsea Wolfe and AGONICA have none |
| Popular tracks (short) | detail `includePopularLeaves=1` | `PopularLeaves` {`size`, `key`, `Metadata[]`} | `ratingCount` on matched tracks | unofficial (seen in live response) | 5 tracks, all from MACHINA. `key`: `/library/sections/5/all?album.subformat!=Compilation,Live&artist.id=30087&group=title&limit=100&ratingCount>=1&resolveTags=1&sort=ratingCount:desc&type=10` |
| Albums inline | detail `includeChildren=1` | `Children` {`size`, `Metadata[]`} | library | unofficial (seen in live response) | 15 albums; Black Sabbath 100 |
| Extras inline | detail `includeExtras=1` | `Extras` {`size`} | local extras | unofficial (seen in live response) | `size` 0 |
| Extras | `GET /library/metadata/{artist}/extras` (`libraryMetadataGetExtras`) | `Metadata[]` | local extras files | official | empty |
| Top listeners | `GET /library/metadata/{artist}/users/top` (`libraryMetadataGetUsersTop`) | — | — | official | 404 on this server |

## Hubs

### `GET /hubs/metadata/{artist}` (`hubsGetMetadataMetadata`)

Spec: "Currently only for music sections". Params `count`, `onlyTransient`. The server builds every hub `key` with `artist.id={id}`, so an album or track id gives the same four hubs, all empty (live: `/hubs/metadata/30203`, `/hubs/metadata/30206`). Use artist ids only.

| hubIdentifier | Title | Type | `key` | Live result |
|---|---|---|---|---|
| `artist.mostplayedtracks` | Most Played | track | `/library/sections/5/all?artist.id={a}&type=10&sort=viewCount:desc&viewCount>=10` | Smashing Pumpkins: 0 (no track has 10 plays; top is 9). Black Sabbath: 10 items, all "Sabbath Bloody Sabbath" from different albums |
| `artist.mostpopulartracks` | Most Popular Tracks | track | `/library/sections/5/all?artist.id={a}&type=10&sort=ratingCount:desc&group=title` | 10 items, `more` true: 1979, Today, Bullet With Butterfly Wings… Black Sabbath: 9 copies of "Paranoid" and 1 "Paranoid (Live)", from different albums |
| `artist.albums` | Albums | album | `/library/sections/5/all?artist.id={a}&type=9&sort=year:desc` | 6 by default; `count=50` gives all 15 |
| `music.videos.popular.new` | Music Videos | clip | `/library/sections/5/extras/all?extraType=4&type=8&artist.id={a}` (path unofficial: not in the spec index) | 0 for all four artists; `/library/sections/5/extras/all?extraType=4` is empty for the whole section |

- All hubs have `style` `shelf` and `context` `hub.{hubIdentifier}`.
- `count` changes the album hub (6 to 15) but not the popular hub (stays 10).
- `onlyTransient=1`, `includeStations=1`, `includeRelated=1` and `includePopularLeaves=1` on this endpoint change nothing (live, byte-identical answers).
- Unmatched AGONICA: same four hubs; popular 1, albums 1.

### `GET /hubs/metadata/{artist}/related` and `GET /library/metadata/{artist}/related`

Both return one hub, `artist.similar` "Similar Artists" (see table above). Nothing else for any artist checked. For an album both are empty (live: `/hubs/metadata/30203/related`, `/library/metadata/30203/related`).

### `GET /hubs/metadata/{id}/postplay` (`hubsGetMetadataMetadataPostplay`)

Empty for the artist (live).

## Popular and Most Played: which call to use

- The media-queries guide (`guide/media-queries.md`, "Grouping") gives `type=10&sort=ratingCount:desc&group=title` as the popular-tracks query, so one title shows once.
- The hub's inline `Metadata` is not grouped on this server: Black Sabbath's popular hub holds "Paranoid" 9 times and "Paranoid (Live)" once. Most Played holds "Sabbath Bloody Sabbath" 10 times.
- The hub `key` is grouped: Smashing Pumpkins gives 182 tracks with 182 unique titles. But `group=title` can keep a copy without `ratingCount` (from an unmatched album). "Today" is second in the hub (Rotten Apples, `ratingCount` 1 096 943) and is missing from the top of the `key` answer; the kept "today" is from unmatched Siamese Dream (position 159).
- `PopularLeaves` filters `ratingCount>=1` and drops compilations and live albums. Smashing Pumpkins then gets only MACHINA tracks, because the other studio albums are unmatched.
- Most Played: grouping loses counts. `sort=viewCount:desc&group=title&viewCount>=1` gives Smashing Pumpkins 127 tracks, top "Stand Inside Your Love" (7 plays); "The Everlasting Gaze" (9 plays) is not in the top 6. Without `group` (`viewCount>=1`): 140 tracks, top The Everlasting Gaze 9, then Stand Inside Your Love 7 twice (MACHINA and Rotten Apples). Black Sabbath grouped: `viewCount>=10` gives 1 track (Sabbath Bloody Sabbath, 27); `viewCount>=1` gives 205.
- For Most Played: use `GET /library/sections/{id}/all?type=10&artist.id={a}&sort=viewCount:desc&viewCount>=1` without `group`, with a page of about 100, and keep the first track of each title on the client. The hub's `viewCount>=10` floor hides the row for most artists (Smashing Pumpkins: empty).
- Adding `ratingCount>=1` to the hub `key` fixes both problems: `GET /library/sections/5/all?type=10&artist.id={a}&sort=ratingCount:desc&group=title&ratingCount>=1`. Smashing Pumpkins: 85 tracks, the same top 10 as the hub, in the same order. Black Sabbath: 267 tracks, top 10 distinct songs (Paranoid (Live), Paranoid, Iron Man, War Pigs/Luke's Wall, War Pigs…). Titles that differ only in spelling ("N. I. B." and "N.I.B.") still both appear.
- For a client: use that query, paged, for popular tracks. Do not use the hub inline items. `ratingCount` exists only on tracks of matched albums, so an artist with no matched albums gets an empty list.

## Params that change the answer

On `GET /library/metadata/{artist}`. Each one was tested alone against the plain answer (live). None is in `op.mjs` output for `libraryMetadataGetSlash`. The spec names two only in prose: `libraryPostFile` says "any of the parameters passed to the metadata details endpoint (e.g. `includeExtras=1`)", and `guide/metadata-response.md` ("`Children` Object") says metadata providers return `Children` "when a request with `includeChildren=1` is passed" (written for TV shows and seasons).

| Param | Adds | Status |
|---|---|---|
| `includeStations=1` | `Stations` (artist radio) | unofficial (seen in live response) |
| `includePopularLeaves=1` | `PopularLeaves` (5 tracks + `key`) | unofficial (seen in live response) |
| `includeRelated=1` | `Related.Hub[]` (`artist.similar`, 5 items) | unofficial (seen in live response) |
| `includeChildren=1` | `Children` (albums) | unofficial (seen in live response) |
| `includeExtras=1` | `Extras` (`size` 0 here) | unofficial (seen in live response) |
| `includePreferences=1` | `Preferences` (`albumSort`) | unofficial (seen in live response) |

No change: `includeConcerts`, `includeOnDeck`, `includeReviews`, `includeExternalMedia`, `includeMeta`, `includeGuids`, `includeUserState`, `includeAugmentations`, `includeRelatedCount`, `includeChapters`, `includeMarkers`, `includeBandwidths`, `includeLoudnessRamps`, `includeTypeFirst`, `includeFullMetadata`, `checkFiles`, and `includeFields=title` (spec `guide/response-customization.md` says these are "requests, not guarantees").

Skipped: `asyncAugmentMetadata` and `augmentCount` (official on `libraryMetadataGetSlash`). They start a server job ("An activity is created"), so a read-only check must not send them.

On `/library/sections/{id}/all` with `type=9`, `includeElements=Format,Subformat` adds nothing (live).

## Albums by type

- Tag lists: `GET /library/sections/5/format?type=9` gives `Album` 48478, `EP` 48641, `Single` 48596. `GET /library/sections/5/subformat?type=9` gives `Compilation` 48479, `Demo` 48656, `Live` 48480, `Remix` 49100, `Soundtrack` 50523. Both paths are unofficial (seen in live response). `GET /library/sections/5/filters?type=9` lists `format` and `subformat` as filters (`probe.md` row "filters").
- Filter: `GET /library/sections/5/all?type=9&artist.id={a}&format={id}` or `subformat={id}`; `album.subformat=Compilation` also works by name. Media queries are official (`librarySectionGetAll` `mediaQuery`, `guide/media-queries.md`); the `format` and `subformat` field names are unofficial (seen in live response).
- Black Sabbath (100 albums; `totalSize` 100 with a page size of 500): Album 80, Single 16, EP 2 (2 have no format). Compilation 20, Live 16, Demo 1, Soundtrack 1, Remix 0. One album can hold a format and a subformat (The End is EP and Live).
- Smashing Pumpkins: only Rotten Apples matches `subformat=Compilation`. Unmatched albums have no format.

## Album-level data

Detail: `GET /library/metadata/{album}` (live: 30163 Oceania, 30144 Rotten Apples, 30203 MACHINA).

| Item | Field | Status | Example (live) |
|---|---|---|---|
| Review | `summary` (no separate `Review` element) | official | Oceania: "Following up on, and in many ways amending…" (2 844 chars). Empty for every `local://` album |
| Critic rating | `rating` (0–10) | official | Oceania 8, MACHINA 6 |
| Label | `studio` | official ("record label") | `Hut Recordings`, `Virgin`; `[no label]` on Adore Demos II |
| Release date | `originallyAvailableAt`, `year` | official | `2000-02-28` |
| Styles, moods | `Style[]`, `Mood[]` | unofficial (seen in live response) | MACHINA: `Post-Grunge`…; moods `Sprawling`, `Wry`, `Somber`… |
| Format, subformat | `Format[]`, `Subformat[]` | unofficial (seen in live response) | Rotten Apples: `Album` + `Compilation` |
| Track counts | `leafCount`, `viewedLeafCount` | official | Oceania 13 / 2 |
| MusicBrainz id | `Guid[]` `mbid://` | official | `mbid://55ef32fe-13ec-353d-b768-48216b3fd821` |
| Plays, skips | `viewCount`, `skipCount`, `lastViewedAt` | official / skipCount unofficial | MACHINA 64 plays |
| Loudness | `loudnessAnalysisVersion` | unofficial (seen in live response) | `"2"` |
| Blur colours | `UltraBlurColors` | unofficial (seen in live response) | — |

- List rows (`/library/metadata/{artist}/children` and `/library/sections/5/all?type=9&artist.id=`) carry `summary`, `rating`, `studio`, `Genre`, `UltraBlurColors` but no `Style`, `Mood`, `Format`, `Subformat`, `Guid` or `leafCount`.
- `/library/metadata/{id}/children` is not in the spec index: unofficial (seen in live response). `/library/metadata/{id}/allLeaves` is official (`libraryMetadataGetAllLeaves`).
- Album `includeRelated=1` gives an empty `Related`; `includeStations`, `includePopularLeaves`, `includeOnDeck` add nothing. Album hubs and related are empty (see Hubs).

## Track-level data

Detail: `GET /library/metadata/30206` (Stand Inside Your Love).

| Item | Field | Status | Example (live) |
|---|---|---|---|
| Popularity | `ratingCount` | official ("Number of ratings under this metadata") | 396 970. Only on tracks of matched albums |
| Moods | `Mood[]` | unofficial (seen in live response) | `Sprawling`, `Dramatic`, `Rousing`… Detail only, not in `/children` rows |
| Label | `parentStudio` | unofficial (seen in live response) | `Hut Recordings` |
| Album year | `parentYear` | unofficial (seen in live response) | 2000 |
| User rating | `userRating`, `lastRatedAt` | official / `lastRatedAt` unofficial | in `/children` rows |
| MusicBrainz id | `Guid[]` | official | `mbid://5707049d-…` |
| Plays | `viewCount`, `lastViewedAt` | official | 7 |

- `includeOptionalElements=musicAnalysis` (named in `guide/response-customization.md`) adds nothing on this server.
- No track had `originalTitle` (track artist) in MACHINA.

## Sonic calls

- `GET /library/metadata/{id}/nearest` (`libraryMetadataGetNearest`): 403 for the artist, an album and a track (live). The server reports `myPlexSubscription` false and its `ownerFeatures` holds `radio` and `loudness` but not `music-analysis` (live: `/`). `plex-pass-replication.md` says sonic analysis needs Plex Pass on the server admin account.
- `/library/sections/{id}/nearest` and `/computePath` need sonic data too. Not called.

## Artist radio

- `GET` on the station `key` gives 404 (live: `/library/metadata/30087/station/{uuid}?type=10`).
- Play it with `POST /playQueues?type=audio&uri=server://{machine}/com.plexapp.plugins.library{station key}`. This works without Plex Pass and gives 5 items from similar artists, growing by 5 on each refill (`probe.md` rows 5, 15, 16, 17).
- Chelsea Wolfe has no `Stations`. Chelsea Wolfe has no Similar Artists hub. Both facts are live; whether the first follows from the second is not verified.

## Plexamp shows, PMS does not expose

| Plexamp feature | PMS |
|---|---|
| Albums split by type (`ux-research.md` 1.5 "Artist page") | Yes: `format` and `subformat` filters (above) |
| Popular tracks with a flame (same row) | Yes: `artist.mostpopulartracks`, `PopularLeaves`, `ratingCount` |
| Similar artists (same row) | Yes: `artist.similar` hub, `/similar`, `Similar[]` tags for artists not in the library |
| Artist radio (same row; settings "Include External Media", degrees of separation in 1.6) | Station key yes. The degrees and external-media settings: no param found |
| Music videos | Hub exists (`music.videos.popular.new`); empty on this server |
| "Appears on" (Plexamp 3.9.1 release notes; see `collab-artists-research.md`) | No hub, field or param found; Plexamp's data source is not known |
| Concerts, top tracks in a genre | No hub, field or param found. `includeConcerts=1` changes nothing. No source in this repo says Plexamp shows them |

## Not verified

- The upstream source of `summary`, `Style`, `Mood`, `Similar`, critic `rating` and `ratingCount` (AllMusic and Last.fm are the usual claims). No response or spec text names them; only `mbid://` proves MusicBrainz.
- Why Chelsea Wolfe has no artist radio.
- Music video and extras shapes: the server has none.
- `/nearest`, "Sonically similar" and album/track radio on a server with Plex Pass.
- Whether `/similar` ever returns more than 10.
- The data source of Plexamp's "Appears on", and whether Plexamp shows concerts.
