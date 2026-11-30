# Music: albums and tracks with more than one artist

Checked on 2026-11-30. Question: how do music apps show collaborations, "feat." guests, split albums and "A & B" albums, and what can SamSUCKS build from PMS data for the artist page and the album page? Brief: `project/music/artist-page-brief.md` ("Collaborations").

Nothing here was run on a TV. The PMS facts marked "live" come from the probe in `artist-page-brief.md` (lines 130–138). Every other claim has a source ID; the table under "Sources" gives the URL. "Secondary" marks a source that is not the vendor's own (a user post, a distributor help page, a third-party library).

## Short answer

Common patterns across the apps:

1. **Two artist levels.** Every service keeps an album artist (or release artist) and a track artist. Compilations use the literal "Various Artists" as album artist, never as track artist (SP2, AM1, PX2, ND1, MB2).
2. **One artist per field, many fields.** Spotify, Apple, Tidal, Navidrome, Jellyfin and MusicBrainz store a list of artist objects, not one joined string. Spotify and Apple reject "A & B" as one artist name, except for a fixed act such as "Simon & Garfunkel" (SP1, SP2, AM1, TD1, OS1, MB3).
3. **Display string and link list are separate.** The app shows one string ("Alice feat. Bob", "A & B") and links each name in the list to its own artist page (ND1, OS1, MB3).
4. **"feat." leaves the title in the data.** Spotify forbids guest names in titles. Apple adds "(feat. X)" to the shown title itself, from the Featuring role. YouTube Music shows "(feat. …)" in the title (SP1, SP2, AM1, YT2).
5. **Guest page section "Appears On".** Spotify, Apple, Jellyfin and Plexamp list albums where the artist is a track artist but not the album artist in a section called "Appears On" (SP3, AM2, JF1, PX5). YouTube Music has no such section in any primary source.

What a Plex client can build from PMS data:

| Pattern | From PMS? | Why |
|---|---|---|
| Album artist on the album page | Yes | `parentTitle` on the album, `grandparentTitle` on the track (PPY1) |
| Track artist line when it differs from the album artist | Yes | `originalTitle` on the track holds the track artist (PPY1, live). Plexamp hides the line when the two match (PX6) |
| Split "A feat. B" into two links | Only by parsing the string on the client | PMS returns one string; it does not split it into artist items (live, PX9). Plexamp splits it in the client and links only names that exactly match an artist in the library (PX9, PX10) |
| "A & B" album artist as two artists | No | PMS keeps one album artist. "A & B" becomes one artist item (PX11, PX12) |
| "Appears On" on the guest's page | Not found in PMS | Plexamp shows it (PX5), but no hub, field or filter for it is known (`artist-metadata.md` line 169). See "Not verified" |
| Guest tracks where the guest has no album in the library | No | A track artist with no album of their own gets no artist item (PX9, PX12) |

## 1. Plex and Plexamp

### How PMS stores artists

| Fact | Source |
|---|---|
| Album: `parentTitle` is the album artist. Track: `grandparentTitle` is the album artist, `originalTitle` is "The artist for the track." | PPY1 (python-plexapi, secondary) |
| The official PMS spec does not document `originalTitle` as the track artist. It says: "When present, used to indicate an item's original title, e.g. a movie's foreign title." | `.claude/skills/plex-api/spec/openapi.json` (local copy of the official spec) |
| Live: `originalTitle` holds the whole credit as one string, for example "Ronnie James Dio feat Black Sabbath" and "Puscifier Feat. Maynard James, Keenan & Danny Lohner". PMS does not split it into artist items. A guest named only in `title` ("Free To Die (Feat. Filter)") has no `originalTitle`. | `artist-page-brief.md` lines 135–136 |
| For compilations, Plex says: "The 'Album Artist' for each track should be the literal `Various Artists`" and "The 'Artist' for each track is whichever artist performed that track." | PX2 |
| "Prefer local metadata" means "Plex will expect that you have embedded metadata tags for Track, Album, and Artist (and potentially Album Artist) for each track." Plex does not recommend it by default. | PX1 |
| No PMS setting for artist separators is in Plex's support pages. | PX1, PX2 (searched; none found) |

### What Plex staff say

| Who | Date | Statement | Source |
|---|---|---|---|
| elan (Plex co-founder, forum `staff` flag) | 2025-03-06 | On multi-artist support: "lots of work to do, not currently working on it." | PX3 #216 |
| elan | 2025-04-02 | "search should return tracks which match what the media server considers to be a track artist" | PX3 #232 |
| elan | 2025-04-05 | "You can't search for track artists as artists. You can search for tracks by track artists." | PX3 #248 |
| elan | 2026-11-04 | "(fwiw I agree it's a nice feature, and I'm chiming in here to note that you're not being ignored.)" | PX3 #325 |
| TeknoJunky (Plex Ninja, forum moderator) | 2020-06-30 | On a split album: "it just boils down to plex lack of support for multiple artists (for both album artists, and track artists)". He files split EPs under "Various Artists". | PX11 #12 |
| PMS beta notes | not opened | "(Search) Ability to search for track artists" (1.23.2.4600 beta). | PX13 (from a search result; release note text not opened) |

The feature request "Better support for albums and tracks with multiple artists" has been open since 2015-09-23 (PX3).

### What Plexamp shows (official release notes, posted by elan)

| Version, date | Note | Source |
|---|---|---|
| 1.0, 2018-01-12 | "Show track artist over album artist in the play queue." | PX4 #1 |
| 3.9.1, 2022-01-19 | "'Appears On' section on artist page." | PX5 #37 |
| 4.0.1, 2022-02-19 | "In many cases you can now browse to track artists (even if there are more than one)!" and "Add actions to navigate to track artists." | PX7 #39 |
| 4.7.0, 2023-05-03 | "Don't show track artist line if they match album artist." | PX6 #56 |
| 4.8.0, 2023-07-18 | "Make Go To Artist menu nested for items with multiple artists." | PX8 #61 |

### How Plexamp does it (users, secondary)

- certuna, 2024-06-10: "the Plex server can store only 1 Artist value, say 'Alice feat. Bob'. Plexamp takes this string, recognises 'feat.' is a separator, so separates it client-side". It works only for track artists, only in Plexamp, and links only artists "that have an album in your library". Same-name artists show twice. A file with two ARTIST values keeps only the first. He says the scanner "will split 'Alice feat. Bob' and 'Alice, Bob' but not 'Alice;Bob'" (PX9 #188). This conflicts with the live data, where "Ronnie James Dio feat Black Sabbath" stays one string. See "Not verified".
- x1ao4, 2025-06-11: "Appears On" lists album X on artist B's page when a track on X has B as the **whole** track artist (the "Various Artists" compilation case). A track by "A feat. B" links to both pages, "but album X will not appear on artist B's page". Plexamp splits on "A feat. B", "A ft. B", "A with B", "A and B", "A & B", "A, B", "A / B", "A + B" and "A featuring B" (PX10 #282).
- x1ao4, 2024-09-27: for an album that MusicBrainz credits to two artists ("Love for Sale", Tony Bennett and Lady Gaga), Plexamp shows it under "Appears On" for the second artist, though the library holds only one album artist (PX10 #201). The data source for this is unknown.
- Frnot, 2023-03-22: with one ARTIST field per artist in a FLAC file, Plexamp shows them "joined with just a semicolon" (PX14). This conflicts with certuna's "only the first value is read".
- Users report "A & B" as album artist becomes one artist item, and track artists are searchable but get no artist page (PX12).

## 2. Streaming services

| | Spotify | Apple Music | Tidal | YouTube Music |
|---|---|---|---|---|
| Album artists | List of artist objects (SP4). Up to 3 main artists; 4 or more become "Various Artists" (SP2) | List of Primary artists. 5 or more become "Various Artists" (AM1) | `artists` to-many relationship on the album (TD1) | Not checked |
| "A & B" as one name | Not allowed; each artist in its own field (SP1, SP2) | Not allowed ("Compound Artist"), except fixed acts such as "Simon & Garfunkel" (AM1) | Not checked | Not checked |
| "feat." guest on the album page | Guest is a Featured artist in the track's artist list, not in the title (SP1, SP2) | Featuring role. Apple adds "(feat. X)" to the shown title: "the featured artist name will automatically be added by Apple Music or iTunes to the album or track title" (AM1) | `artists` to-many relationship on the track (TD1). Display: guest in title and beside main artist (TD2, secondary) | Shown in the title, for example "Don't Waste My Time (feat. Ella Mai)" by Usher (YT2) |
| Guest's artist page | "Appears On" (`album_group` value `appears_on`, SP4). Secondary: features and remixes go there (SP3) | API view `appears-on-albums` (AM2). The Featuring role "ensures that the album will show up on the featured artist's page" (AM3) | `get_albums_other`: "albums the artist has appeared on as a featured artist" (TD3, unofficial library) | YouTube's "Releases" section shows only "releases where you are listed as a primary artist" (YT1, describes the YouTube Official Artist Channel). "Featured on" lists playlists (YT3, secondary) |

Spotify's rule text: "List each artist's name in a separate field" and "You shouldn't include any artists' names in your track or release titles" (SP1). The style guide: "Featured or collaborating artist's names must not be referenced in product/track titles" and "Each artist field must contain only one artist name" (SP2; marked CONFIDENTIAL, hosted on a Contentful CDN, origin not confirmed).

Apple's join format in titles: "(feat. Artist 1 & Artist 2)", "(feat. Artist 1, Artist 2 & Artist 3)", lowercase "feat." only (AM1).

Split albums: no service source describes a split-album layout. Spotify and Apple treat each act as a Primary artist, so the release sits on both pages (SP2, AM1; inferred).

## 3. Jellyfin and Navidrome

| | Jellyfin | Navidrome |
|---|---|---|
| Fields | Album artists and artists. Web artist page: "Albums" where the artist is AlbumArtist, "Appears On" where the artist is a contributing artist (JF1) | `ARTIST`/`ALBUMARTIST` (singular) and `ARTISTS`/`ALBUMARTISTS` (multi-value). The singular tag is the display name; the plural tag gives the linkable artists (ND1) |
| Multi-value tags | Read by default (ID3v2.4, Vorbis) (JF3, secondary: maintainer gnattu) | Read; "multi-valued tags are never split" (ND1) |
| Separators | Off by default. Per-library options `UseCustomTagDelimiters`, `CustomTagDelimiters` (single characters), `DelimiterWhitelist` (for names such as "AC/DC"), `PreferNonstandardArtistsTag`. Merged 2024-09-08 (JF2). Strings such as " feat. " cannot be delimiters (JF2, gnattu) | On by default for singular tags: `" / "`, `" feat. "`, `" feat "`, `" ft. "`, `" ft "`, `"; "`, case-insensitive. `Scanner.ArtistSplitExceptions` lists names never split (ND1, ND3) |
| Display join | Not checked | `Scanner.ArtistJoiner`, default `" • "`, used when only the plural tag exists (ND1, ND3) |
| Subsonic API to clients | n/a | OpenSubsonic: `artists[]`, `displayArtist` ("Artist 1 feat. Artist 2"), `albumArtists[]`, `displayAlbumArtist` ("Artist 6 & Artist 7"), `contributors[]` (OS1). `Subsonic.ArtistParticipations` (default false) adds "albums where the artist participates" to an artist's album list (ND3) |

Navidrome added multi-artist albums and tracks in 0.55.0 (2025-03-09) (ND2).

Jellyfin bug history (secondary): a guest album showed under both "Albums" and "Appears On" (JF4, fixed in 10.9 per comments). The Android TV client had no "Appears On" row in 2021 (JF4).

## 4. MusicBrainz and tags

| Fact | Source |
|---|---|
| An artist credit names the main artist(s) of a release, release group, track or recording. "each artist's name is followed by a join phrase to connect with the next artist's name" | MB1 |
| "Featured artists should always be entered in the artist credit, not in the titles." Example: "Song Name (featuring Artist 2)" → title "Song Name", credit "Artist 1 featuring Artist 2" | MB2 |
| Default join phrases when none is printed: "an ampersand between the last two artists, and a comma between the others" | MB2 |
| Compilations are credited to "Various Artists", or to the DJ or compiler when one is credited | MB2 |
| Picard tag `artist`: "The track artist names, separated by the specified join phrases." Tag `artists`: "A multi-value tag containing the track artist names" (since Picard 1.3). `albumartists`: multi-value (since Picard 3.0) | MB3 |
| File frames: `artist` = ID3 `TPE1`, Vorbis `ARTIST`, MP4 `©ART`. `artists` = ID3 `TXXX:Artists`, Vorbis `ARTISTS`, MP4 `----:com.apple.iTunes:ARTISTS`. `albumartist` = `TPE2`/`ALBUMARTIST`/`aART`. `albumartists` = `TXXX:ALBUMARTISTS`/`ALBUMARTISTS` | MB4 |
| ID3v2.3 `TPE1`: main artists "are seperated with the "/" character" | ID1 |
| ID3v2.4: text frames hold a null-separated list (quoted by certuna, PX3 #80, and gnattu, JF3; spec text not opened) | ID2 |

So a well-tagged file carries both a display string with join phrases (`ARTIST` = "Alice feat. Bob") and a clean list (`ARTISTS` = "Alice", "Bob"). PMS reads one artist value per track (PX9, secondary) and exposes one string in `originalTitle` (live). It does not expose `ARTISTS`.

## What this means for SamSUCKS (summary, not a decision)

- Album page: show `parentTitle` as the album artist. On each track, show `originalTitle` when it differs from the album artist (compare without case: PX6, and PX4 post #77, 2024-12-16, "Make track artist display check case insensitive"). `app/js/screens/album.js` line 50 already does the first part.
- Artist page: PMS gives no list of guest appearances. An "Appears On" row needs a server source that is not yet found.
- "feat." links: possible only by splitting `originalTitle` in the client and matching names to library artists, as Plexamp does. Same-name and spelling mismatches fail (PX9).

## Sources

| ID | URL | Kind |
|---|---|---|
| PX1 | https://support.plex.tv/articles/upgrade-music-libraries-new-metadata-system/ | Plex official |
| PX2 | https://support.plex.tv/articles/200265296-adding-music-media-from-folders/ | Plex official |
| PX3 | https://forums.plex.tv/t/better-support-for-albums-and-tracks-with-multiple-artists/116658 (posts by number: `/116658/{n}`) | Forum; elan posts are staff, others users |
| PX4 | https://forums.plex.tv/t/plexamp-release-notes/221280/1 (and /77) | Plex official (elan) |
| PX5 | https://forums.plex.tv/t/plexamp-release-notes/221280/37 | Plex official (elan) |
| PX6 | https://forums.plex.tv/t/plexamp-release-notes/221280/56 | Plex official (elan) |
| PX7 | https://forums.plex.tv/t/plexamp-release-notes/221280/39 | Plex official (elan) |
| PX8 | https://forums.plex.tv/t/plexamp-release-notes/221280/61 | Plex official (elan) |
| PX9 | https://forums.plex.tv/t/better-support-for-albums-and-tracks-with-multiple-artists/116658/188 | Secondary (user certuna) |
| PX10 | https://forums.plex.tv/t/better-support-for-albums-and-tracks-with-multiple-artists/116658/282 (and /201) | Secondary (user x1ao4) |
| PX11 | https://forums.plex.tv/t/artist-name-for-a-split-album/609000 | Forum; TeknoJunky is a Plex Ninja moderator |
| PX12 | https://forums.plex.tv/t/how-do-you-get-plex-to-recognize-multiple-album-artists-and-track-artists/632069 | Secondary (users) |
| PX13 | https://forums.plex.tv/t/plex-media-server/30447/439 | Plex official release notes (seen in search result only) |
| PX14 | https://forums.plex.tv/t/change-separator-for-displaying-multiple-artists-on-a-track/835402 | Secondary (user Frnot) |
| PPY1 | https://github.com/pkkid/python-plexapi/blob/master/plexapi/audio.py (Track docstring, lines 506–518) | Secondary (third-party library) |
| SP1 | https://support.spotify.com/us/artists/article/metadata-formatting-guidelines/ | Spotify official |
| SP2 | https://assets.ctfassets.net/jtdj514wr91r/2MCgL0vUEcl8MJijHPcLG1/17e8114c81872a85a34dca6b9f4e5f41/Spotify_Music_Metadata_Style_Guide_V2.2.0.pdf | Spotify style guide v2.2 (marked CONFIDENTIAL; host not confirmed as Spotify's) |
| SP3 | https://support.lacupulamusic.com/hc/en-us/articles/222953747-Artists-Roles-on-Spotify-and-what-they-mean | Secondary (distributor) |
| SP4 | https://developer.spotify.com/documentation/web-api/reference/get-an-artists-albums | Spotify official API |
| AM1 | https://help.apple.com/itc/musicstyleguide/en.lproj/static.html (sections 2.3, 2.4, 2.7, 2.13) | Apple official |
| AM2 | https://developer.apple.com/documentation/applemusicapi/get-a-catalog-artist | Apple official API |
| AM3 | https://www.apple.com/au/itunes/lp-and-extras/docs/iTunes_Package_Music_Specification5.2.pdf | Apple official (older spec 5.2) |
| TD1 | https://tidal-music.github.io/tidal-api-reference/ | Tidal official API |
| TD2 | https://support.routenote.com/kb-article/how-do-artist-roles-appear-in-stores/ | Secondary (distributor) |
| TD3 | https://0-7-x--tidalapi.netlify.app/api | Secondary (unofficial library) |
| YT1 | https://support.google.com/youtubemusic/answer/9048214?hl=en | YouTube official |
| YT2 | https://music.youtube.com/search?q=Usher+Don%27t+Waste+My+Time++ft.+Ella+Mai | YouTube Music UI (search page text) |
| YT3 | https://9to5google.com/2018/05/24/new-youtube-music-hands-on-gallery/ | Secondary (press, 2018) |
| JF1 | https://github.com/jellyfin/jellyfin-web/pull/3628 | Jellyfin official repo (merged 2022-05-12) |
| JF2 | https://github.com/jellyfin/jellyfin/pull/12385 | Jellyfin official repo (merged 2024-09-08) |
| JF3 | https://github.com/jellyfin/jellyfin/issues/15283 | Jellyfin repo; maintainer comments |
| JF4 | https://github.com/jellyfin/jellyfin/issues/6271 | Jellyfin repo; user report |
| ND1 | https://www.navidrome.org/docs/usage/library/tagging/ | Navidrome official |
| ND2 | https://github.com/navidrome/navidrome/releases/tag/v0.55.0 | Navidrome official |
| ND3 | https://www.navidrome.org/docs/usage/configuration/options/ | Navidrome official |
| OS1 | https://opensubsonic.netlify.app/docs/responses/child/ | OpenSubsonic spec |
| MB1 | https://musicbrainz.org/doc/Artist_Credits | MusicBrainz official |
| MB2 | https://musicbrainz.org/doc/Style/Artist_Credits | MusicBrainz official |
| MB3 | https://picard-docs.musicbrainz.org/en/latest/variables/tags_basic.html | MusicBrainz Picard official |
| MB4 | https://picard-docs.musicbrainz.org/en/latest/appendices/tag_mapping.html | MusicBrainz Picard official |
| ID1 | https://id3.org/id3v2.3.0 (section 4.2.1, TPE1) | ID3 informal standard |
| ID2 | https://id3.org/id3v2.4.0-frames | ID3 informal standard (not opened) |

## Not verified

1. Where Plexamp gets "Appears On" data: a hub, a filter on track artist, or MusicBrainz credits on plex.tv. Test with GET only: `GET /library/sections/{id}/all?type=10&artist.id={guest}` and `type=9`, and the artist's `/hubs/metadata/{id}` keys, for an artist who is a whole track artist on a "Various Artists" album.
2. Whether the PMS scanner splits "A feat. B" or "A, B" into artist items (certuna, PX9). The live data shows "Ronnie James Dio feat Black Sabbath" (no dot) and a comma-and-ampersand credit unsplit. Test a track tagged exactly "Alice feat. Bob".
3. What PMS stores for a file with two ARTIST values: the first only (PX9) or both joined by ";" (PX14).
4. Whether PMS returns any per-track artist list other than `originalTitle` (for example a tag array) in `/library/metadata/{track}`.
5. How Plexamp builds "Go To Artist" links: exact name match to library artists (PX9) or another call.
6. Spotify's split-album layout and Apple's split-album layout in the apps (only the metadata rules were read).
7. YouTube Music: whether any artist page section lists releases where the artist is a guest.
8. Tidal app section names on the artist page ("Appears On" or other); only the unofficial library and a distributor page name it.
9. Apple Music: the "Appears On" section label in the app UI (the API view name `appears-on-albums` is confirmed, AM2).
10. ID3v2.4 null separator: spec text not opened here.
11. Which Jellyfin release first shipped the delimiter options (merge date 2024-09-08; comments say 10.9 and 10.10).
