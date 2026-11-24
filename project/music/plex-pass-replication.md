# Music: Plex Pass features and what SamSUCKS can do

Checked on 2026-11-24. This file adds to `project/music/ux-research.md` (Part A, sections 5, 6, 9). It does not repeat that table. It answers four questions per feature: where the gate sits, which call to make, whether SamSUCKS can build it from free data, and what the Plex terms say.

## Short answer

- Plex does not put a licence check in the PMS HTTP API for most of these features. Gates come in three kinds:
  1. **Data gate (server).** The server only makes the data when the server admin account has Plex Pass (sonic analysis, LyricFind, loudness analysis). Without the data, the call returns nothing or fails.
  2. **App gate (Plexamp).** The feature is code inside Plexamp with no server call (equaliser, visualisers, Sweet Fades, Guest DJ, Sonic Sage). Plexamp checks the Pass. No server enforces it.
  3. **plex.tv entitlement.** I found no source that says Plexamp reads the listener's Pass from plex.tv. Not verified.
- Whether PMS refuses a sonic or station call on a server with no Pass, when the data does exist, is Not verified. No live server was reachable (see "Live server").
- **Terms risk.** The Plex Terms of Service (section "Restrictions", under License) forbid "replicating any exclusive Plex Pass functionality" and "obtaining Plex Pass functionality without a valid Plex Pass". Plex's pages name Track Radio, Guest DJ, Mix Builder, Sonic Sage, LyricFind and visualisers as Pass features. This file marks cloning those as **not recommended**. This is a reading of the text, not legal advice. Ask Plex before shipping any of them.

## Sources

| Key | URL | Trust |
|---|---|---|
| SPEC | https://developer.plex.tv/pms/ (OpenAPI 1.2.3, read offline with the `plex-api` skill; `op.mjs <operationId>`) | Plex official |
| PPY | https://github.com/pkkid/python-plexapi (`plexapi/audio.py`, `library.py`, `server.py`, `media.py`, `playqueue.py`, master, read 2026-11-24) | Open source, not Plex |
| TOS | https://www.plex.tv/about/privacy-legal/plex-terms-of-service/ | Plex official |
| P1 | https://support.plex.tv/articles/sonic-analysis-music/ | Plex official |
| P3 | https://support.plex.tv/articles/201751006-plex-pass-feature-overview/ | Plex official |
| P4 | https://support.plex.tv/articles/215238778-automatic-lyrics-from-lyricfind/ | Plex official |
| PASS | https://www.plex.tv/plex-pass/ | Plex official |
| ANN | https://forums.plex.tv/t/public-api-docs-for-pms-are-here/930957 | Plex staff announcement |
| P6 | https://www.plex.tv/blog/free-bird-plexamp-spreads-its-wings-for-every-music-lover/ | Plex official |
| P10, P12, P13, P14, P15 | forum posts listed in `ux-research.md` Part A "How to read this file" | Staff or user logs, labelled there |

Other keys (P2, P5, P23 and so on) are in the `ux-research.md` key table. A fact marked "(ux-research)" was not re-read today.

Fetch notes: `support.plex.tv` and `plex.tv` returned 403 to the page-fetch tool and 200 to `curl`. I read P1, P3, P4, PASS and TOS with `curl` today. There is no separate "developer terms" or "API terms" page. `developer.plex.tv/pms` has no terms section, and the spec `info` block has `license: Apache 2.0` and no `termsOfService`. The `https://www.plex.tv/about/privacy-legal/plex-api-terms-of-use/` URL returns 404.

## Live server

Skipped. No `PLEX_SERVER_URL` or `PLEX_TOKEN` is set in the environment, and policy blocks reading `.env` through the shell. Every "Plain server" answer below is therefore from documents, not from a call. The calls to run later are in "Not verified".

## 1. Where each gate sits

Legend: **Server** = PMS makes or withholds the data. **Plexamp** = client code only. "Plex says" = a Plex page states it. "(inferred)" = my reading.

| Feature | Gate | Evidence |
|---|---|---|
| Sonic analysis (the data behind all sonic rows) | Server. Needs Pass on the **server admin account**. PMS 1.24.0+, 64-bit only. | P1: "requires an active Plex Pass subscription for the Server admin account". |
| Track Radio, Album Radio | Data gate: needs sonic data from the server. Plex says it is a Pass feature. | P1 lists both under "Features Available with Sonic Analysis". P1: "new functionality based on sonic data is currently only available when using Plexamp for playback" (a product statement, not an API restriction). |
| Sonically Similar / Related | Data gate (same). | P1. |
| Sonic Adventure | Data gate (same) plus an app check for restricted users. | P1 (analysis); P12 staff post: disabled for restricted Home users (ux-research). |
| Mixes for You | Data gate (sonic) plus a server task that builds them. | P1: "Your server even looks back further in time and makes a few historical mixes". |
| Library, Time Travel, Style, Mood, Decade stations | Server builds station data. Plex lists "Smart playlists & stations" as free in Plexamp (P6, ux-research). Pass need on the server: Not verified. | P6; P13 user logs (ux-research). |
| Artist Radio | Server (a station on the artist). Pass need: Not verified. | PPY `Artist.station()` (see section 2). |
| Mix Builders | Plexamp (picks) plus server radio data (inferred). | PASS page: "Plexamp Exclusives ... Sonic Sage, Guest DJ, Mix Builders". |
| Guest DJ | Plexamp. Some DJs also need sonic data. | PASS page; P6 (ux-research). |
| Sonic Sage | Plexamp (calls OpenAI with the user's key). | PASS page; P6 (ux-research). |
| LyricFind lyrics | Server. Needs Pass on the **Plex Media Server account**. | P4: "require an active Plex Pass subscription for the Plex Media Server account". Needs internet. |
| Local lyrics (`.lrc`, `.txt`) | Server reads files. Pass need: Not stated. | P4b (ux-research). |
| Loudness analysis and waveform data | Server. Pass for analysis. Plexamp reads the data. | SPEC: `levels` and `loudness` return 404 "when the loudness feature is not available on this PMS". P23 (ux-research). |
| Loudness leveling (playback gain) | Plexamp applies gain. Pass need conflicts (P6 free; P5, P19 Pass). | ux-research section 8. |
| Sweet Fades (crossfade) | Plexamp only. Same conflict. | ux-research sections 5 and 8. |
| Equaliser | Plexamp only. Plex lists it as Pass. | P6, P8 (ux-research). |
| Visualisers | Plexamp only. Soundprint reads server loudness data. Plex lists visualisers as Pass on P3 and PASS-era pages, free on P6. | P3: "visualizers" under Premium Music Features. |
| Downloads | Server option `sync` plus a Pass. Plexamp holds the files. | P6 (ux-research). PASS page: "The Power to Download". |
| Aural Fixations | Plexamp (charts from play history, inferred). | P6 (ux-research). |
| Ratings | None. Core PMS. | SPEC `putRate`; P6. |

Who holds the gate for the **listener**: no source says Plexamp checks the listener's own Pass for server-backed features. P1 and P4 name the server owner's account. For app-only features (EQ, Guest DJ, Sonic Sage) the check must be in Plexamp, because no server call exists (inferred). A listener-side entitlement call to plex.tv is Not verified.

`GET /` fields that hint at the server's state (SPEC `getSlash`): `ownerFeatures` ("A comma-separated list of features which are enabled for the server owner"), `myPlexSubscription` (boolean), `musicAnalysis` (integer, example 2), `version`. The spec example for a Pass server holds `loudness`, `lyrics`, `music-analysis`, `pass`, `premium_music_metadata`, `radio`, `sync`. PPY `server.py` documents `ownerFeatures` as "features allowed by the server owner. This may be based on your PlexPass subscription". The list on a server with no Pass is Not verified.

## 2. Calls a third-party client makes

"In spec" means the path exists in the official spec (`op.mjs`). "Unofficial" means not in the spec. Per `plex-api` rules, mark unofficial use as such.

| Feature | Call | Params | Response | In spec? |
|---|---|---|---|---|
| Similar tracks (Track Radio data, Related) | `GET /library/metadata/{id}/nearest` | `limit`, `maxDistance` (0.0 to 1.0, server default 0.25), `excludeParentID`, `excludeGrandparentID` | `MediaContainer.Metadata[]` of tracks. PPY `Audio.distance` is "Sonic Distance of the item from the seed item" (a per-item attribute; spec does not list it). | Yes (`libraryMetadataGetNearest`). PPY `Audio.sonicallySimilar` uses it. |
| Similar artists or albums | `GET /library/metadata/{id}/nearest` on an artist or album id (PPY uses `Audio` for all three types) | same | same, items of the same type | Spec says "nearest tracks". Use for artist and album is PPY only. |
| Similar items from metadata agents | `GET /library/metadata/{id}/similar` | `count` (default 200) | `Metadata[]` | Yes (`libraryMetadataGetSimilar`). Source of data (sonic or agent): Not verified. |
| Related hubs | `GET /library/metadata/{id}/related` and `GET /hubs/metadata/{id}/related` | `count`, `onlyTransient` on the hubs one | `MediaContainer.Hub[]` (`hubIdentifier`, `title`, `key`, `type`, `Metadata[]`) | Yes (`libraryMetadataGetRelated`, `hubsGetMetadataMetadataRelated`). Hub ids: Not verified. |
| Nearest by analysis values | `GET /library/sections/{id}/nearest` | `values` (required, from a track's `musicAnalysis`), `type=10`, `limit`, `maxDistance` | `Metadata[]` | Yes (`librarySectionGetNearest`). |
| Sonic Adventure | `GET /library/sections/{id}/computePath` | `startID`, `endID` (required), `count` (default 50), `maxDistance` (default 0.25) | `Metadata[]` of tracks from start to end | Yes (`librarySectionGetComputePath`). PPY `MusicSection.sonicAdventure` calls it with only `startID` and `endID`. |
| Station list (Library, Time Travel, tag radios, Mixes for You) | `GET /hubs/sections/{sectionId}` | PPY adds `includeStations=1` by default and `includeMyMixes=1` for "Mixes For You". Spec lists only `count`, `onlyTransient`. | `Hub[]`. PPY finds stations as the hub with `context == 'hub.music.stations'`. | Path yes. `includeStations` and `includeMyMixes`: **unofficial**. |
| Artist Radio | `GET /library/metadata/{artistId}?includeStations=1` | `includeStations=1` | Response has a `Stations` tag holding playlist-like items; each has a `key` such as `/library/metadata/12855/station/{uuid}?type=10` (PPY docstring) | **Unofficial**. PPY `Artist.station()`. |
| Play a station | `POST /playQueues` | `type=audio`, `uri=server://{machineIdentifier}/com.plexapp.plugins.library{stationKey}` (PPY `PlayQueue.fromStationKey`) | Play queue with `Metadata[]` | Path yes (`playQueuePostSlash`). Station URI: **unofficial**. Add `continuous=1` to keep a radio filling (spec param). |
| Mix Builders, Guest DJ, Aural Fixations, Track and Album Radio start | Not found in the spec, PPY or any source read. | | | Not verified. |
| Lyrics (info) | `Media[].Part[].Stream[]` with `streamType` 4 | PPY `LyricStream`: `format` (for example `lrc`), `timed`, `provider` (for example `com.plexapp.agents.lyricfind`), `minLines` | Stream objects on the track metadata | Spec says "4 for lyrics" (ux-research). |
| Lyrics (text) | Fetch path for a lyric stream | | | Not verified. `GET /library/streams/{id}` is documented for subtitles only. |
| Loudness data | `GET /library/streams/{streamId}/levels` (JSON) or `/loudness` (text) | `subsample` | `MediaContainer.totalSamples` (string) and `Level[]` with `v` in dB, one per 100 ms | Yes (`libraryGetStreamsStreamLevels`, `libraryGetStreamsStreamLoudness`). 403 not accessible; 404 stream missing or "loudness feature is not available on this PMS". |
| Start loudness analysis | `PUT /library/metadata/{ids}/analyzeLoudness` | `force`, `manual` | 200 | Yes. Writes to the server. SamSUCKS must not call it (it is an admin job). |
| Downloads | `POST /downloadQueue`, `POST /downloadQueue/{id}/add`, `GET .../items`, `GET .../item/{itemId}/media` | | `DownloadQueue[]` with `id`, `status` (`deciding\|waiting\|processing\|done\|error`), `itemCount` | Yes (spec 0.2.0). That Plexamp uses it: Not verified. |
| Rate | `PUT /:/rate` | `identifier=com.plexapp.plugins.library`, `key={ratingKey}`, `rating`, `ratedAt` | 200; 400 or 404 on bad input | Yes (`putRate`). Scale: PPY documents `userRating` as "0.0 - 10.0 equaling 0 to 5 stars", so one star is 2. |
| Play history (for charts) | `GET /status/sessions/history/all` | `accountID`, `viewedAt` (for example `viewedAt>=1700000000`), `librarySectionID`, `metadataItemID`, `sort=viewedAt:desc`, paging headers | `Metadata[]` | Yes (`statusGetHistoryAll`). Admin sees all users; others see only their own. |

Where a call needs data that a Pass-less server never makes, the call returns an empty `Metadata` or an error. Which of the two: Not verified.

## 3. What SamSUCKS can build from free data

Free fields on tracks, albums and artists (SPEC metadata): `viewCount`, `lastViewedAt`, `userRating`, `Genre[]`, `Style[]`, `Mood[]`, `year`, `originallyAvailableAt`. Filters and sort keys come from `GET /library/sections/{id}/filters` and `/sorts` (spec). Cost figures below are estimates **(inferred)**; none was measured on the 2018 TV.

| Feature | Free algorithm | Requests | CPU on a 2018 TV | What it does not match |
|---|---|---|---|---|
| Library Radio | Fetch the top N tracks by `viewCount:desc` and N by `userRating:desc` (N around 200 each). Pick at random, weight by rating and recent play; skip artists played in the last 5 picks. Refill the queue from the same list. | 2 on start, 0 per refill | Under 1 ms per pick | The server's own weights and its "popularity" signal. |
| Time Travel | Sort tracks by `originallyAvailableAt` (or `year`) ascending and play in order, a page at a time. | 1 per 200 tracks | None | Plex's selection of which tracks represent each year. |
| Genre, Style, Mood, Decade radio | List tag values (section filter choices), then fetch tracks or albums that match one tag. Mood and style are often on albums or artists, not tracks: fetch albums, then `children` (inferred). | 1 list, 1 match fetch, 1 per album | None | Sonic mixing across tags. Tag quality depends on the user's library. |
| Similar artists or albums | Compare the tag sets of two items (Jaccard score on `Genre`, `Style`, `Mood`). One pass over all albums with tags: for 5,000 albums at 5 tags, about 5,000 set comparisons per seed. | 1 per 200 albums to load once; cache | Tens of ms per seed on the TV (inferred) | Audio likeness. Two quiet piano albums with different tags would not match. |
| Artist Radio (free version) | Take the seed artist's albums, then albums with the highest tag overlap, then their tracks. | About 3 plus 1 per album | Low | Plex's artist radio. |
| Sonic Adventure | No free equivalent. A tag-walk from seed A to seed B gives a poor path. | | | Skip. |
| Mixes for You | Read recent history (`viewedAt>=` last 30 days, one account), group albums by main genre, sample tracks. | 1 to 3 history pages | Low | Sonic filler and the clustering. |
| Aural Fixations | Count history rows per artist and album over a period. History paging is the cost: 1 request per page. | Pages of the history | Low | Plex's chart design and rules. |
| Lyrics (local) | Show a lyric stream if the server lists one on the track. No build needed beyond display. | 0 extra if the stream is in the track metadata | Low | LyricFind coverage. |
| Ratings | Write with `PUT /:/rate`. | 1 per rating | None | Nothing. |
| Loudness | Replay-gain-like value from `levels`: needs the server data. A free version needs audio decode in the client, which AVPlay does not expose (Not verified). | | | Skip. |
| Equaliser, visualisers, crossfade | Needs access to the decoded audio. `<audio>` plus Web Audio works in a desktop browser. AVPlay gives no audio data (`project/music/research.md`: no gapless call, one decoder). | | | Skip on the TV. |

## 4. Terms

Read on 2026-11-24 from https://www.plex.tv/about/privacy-legal/plex-terms-of-service/ . Plex gives no separate developer terms page (section "Sources").

| Clause (TOS) | Text | Effect on SamSUCKS |
|---|---|---|
| License, "Restrictions" | "Plex expressly prohibits you and any third parties from: ... (iii) replicating any exclusive Plex Pass functionality as described [link to plex.tv/plex-pass/]; or (iv) obtaining Plex Pass functionality without a valid Plex Pass." | The direct rule for this file. Plex's own pages name the exclusive features: PASS "Plexamp Exclusives: Members-only access to features like Sonic Sage, Guest DJ, Mix Builders, and more"; P3 "sonic music analysis, Guest DJ, Mix Builder, Track Radio, automatic lyrics from LyricFind, visualizers, and more"; PASS also "The Power to Download". Cloning these is **not recommended**. |
| License, "Additional License Restrictions" (e) | You shall not "disable, circumvent, or otherwise avoid or undermine any security device, mechanism, protocol, or procedure implemented in the Plex Solution". | Do not strip or fake a server check. Do not spoof the Plexamp client identity to unlock a gate **(not recommended)**. |
| License, "Additional License Restrictions" (a) | You shall not "use the Plex Solution to create any service, software or documentation that performs substantially the same functionality as the Plex Solution". | Reads broadly on any third-party Plex client. Not specific to Pass. Plex staff invite third-party clients (ANN: "Third-party clients that want to play content from a PMS"). The tension is a project-level question for Plex. |
| "User Obligations", enforcing security | "circumventing any Plex security or authentication measures" is listed as prohibited. | Same as (e). |
| ANN (staff post) | The spec is for "Third-party clients that want to play content from a PMS" and "Tools and services that integrate with PMS for automation or enhanced functionality". Plex "are not planning on vetting or giving official 'Stamps of Approval'". | The spec use is welcome. The post does not waive the TOS. |

Plain reading:

- **Allowed, in my reading:** calling documented endpoints on the user's own server and showing what the server returns. If the owner's server has the data (owner has Pass), the server serves it to the user's token. That is use of the server, not a bypass. A feature that is free in Plexamp (stations, smart playlists, ratings) is not "exclusive".
- **Not recommended:** (1) writing a Track Radio, Mix Builder, Guest DJ, Sonic Sage, LyricFind-like, visualiser or downloads feature of our own to give a no-Pass user what Pass gives (TOS Restrictions iii and iv). (2) Sending Plexamp's identity headers so the server or plex.tv treats SamSUCKS as Plexamp. (3) Forcing a server to run sonic or loudness analysis (`analyzeLoudness`) or editing server settings to turn on gated features. (4) Any fake `ownerFeatures`, `myPlexSubscription` or token trick.
- Whether a free "similar by tags" or "Library Radio" counts as "replicating exclusive functionality" is a judgement call. The free-data builds in section 3 sit in the grey zone for Track, Album and Artist Radio and Mixes for You. Ask Plex in writing (developer forum: https://forums.plex.tv/ "Dev/API Corner") before shipping those.

## Not verified

1. What a server with no Pass returns for `nearest`, `similar`, `related`, `computePath`, `stations`, `levels`: empty 200, 4xx, or data. Run later against the user's server (GET only): `GET /` (`ownerFeatures`, `myPlexSubscription`, `musicAnalysis`), `GET /hubs/sections/{id}?includeStations=1&includeMyMixes=1`, `GET /library/sections/{id}/stations`, `GET /library/metadata/{trackId}/nearest`, `/similar`, `GET /hubs/metadata/{id}/related`, `GET /library/streams/{id}/levels`.
2. Whether PMS checks the **requesting** user's plan for any of these. No source says it does.
3. Whether Plexamp reads the listener's Pass from plex.tv, and which endpoint.
4. The call that starts Track Radio, Album Radio, Mix Builders, Guest DJ and Aural Fixations. None is in the spec or in PPY.
5. The fetch path for lyric text (`streamType` 4) and whether local lyrics need Pass.
6. Which `stations/{n}` number is Library, Time Travel, Style, Mood, Decade (only 1, 2, 7 appear in user logs: ux-research).
7. The `ownerFeatures` string on a server without Pass.
8. Whether `Audio.distance` is in the JSON response, and its field name there.
9. Whether Plexamp uses `/downloadQueue`.
10. Whether any Plex terms apply to third-party clients beyond the consumer TOS. No separate developer terms page was found.
11. Whether the TOS clause (iii) covers a free, tag-based clone of a Pass feature. Needs Plex's answer.
12. Whether AVPlay on a 2018 TV exposes audio data, a gain control or a second player (needed for loudness leveling, EQ, crossfade). See `project/music/research.md` "Not verified".

## Recommendation (proposals)

Build (first music release or soon after):

1. Ratings: `PUT /:/rate`, one star is 2 (0 to 10 scale).
2. Show the server's own `music.stations` hub and "Mixes For You" hub **only when the Home hubs call returns them**. Do not build the content. Play with `POST /playQueues` and `continuous=1` if the server queue is brought into scope (`scope.md` lists server queues out of scope today).
3. Show lyrics only when the track metadata lists a lyric stream and the fetch path is confirmed. Show nothing if none.
4. Free "Library Radio", "Time Travel" and tag stations from section 3, if Plex's answer on the terms is yes, or if Plex confirms they are free features. These are described as free in P6.

Hide (probe at runtime, show only if the call returns content):

5. Sonically Similar, Related, Track Radio, Album Radio, Artist Radio, Sonic Adventure: render only when the call returns tracks. Do not build a tag-based substitute under the same names.
6. Loudness leveling: only if a TV test shows AVPlay can apply gain and `levels` answers 200.

Skip:

7. Guest DJ, Sonic Sage, Mix Builders, Aural Fixations: Plexamp-only, named as Pass exclusives, no server call.
8. Equaliser, visualisers, Sweet Fades: need decoded audio, which AVPlay does not give (Not verified). Named as Pass exclusives.
9. Downloads: a TV app has no offline store plan, and Plex names it a Pass feature.
10. Any clone of a named Pass feature from free data, until Plex agrees in writing.

Rule for the code: gate on **what the server returns**, not on `ownerFeatures` or `myPlexSubscription` (hints only). Never write code that sets, fakes or hides the result of a licence or entitlement check.
