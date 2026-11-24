# Music: UX and feature research

Checked on 2026-11-24. Companion to `project/music/research.md` (Plex API calls, Tizen limits) and `project/music/scope.md`.

Goal: a music tab in SamSUCKS. Plex music libraries only, remote control only, Plex API only. Targets: Plexamp and Spotify TV feature level where a plain Plex server and a Tizen 4 TV allow it.

Parts below: Part A covers Plexamp, the Plex app, Jellyfin and Finamp, with the Plex endpoint behind each feature. Part B covers Spotify, Apple Music, YouTube Music, Amazon Music and Tidal on TV, and the platform TV design rules. Screenshots are in `project/music/img/`. Each part lists its images with source URLs.

## Summary for SamSUCKS

Facts come from the parts below. Items marked **(proposal)** are design choices, not sources.

1. **Navigation.** Spotify and Tidal use a top bar. Apple, YouTube Music and Plex use a left rail. SamSUCKS already has a top nav in `home.js`, so Music is one more item there. Inside Music, Plex's big-screen apps use tabs: Recommended, Library, Collections, Playlists, Categories (Part A 2.1). **(proposal)** Music tab sub-tabs: Home, Artists, Albums, Playlists, Stations when the server has them.
2. **Persistent player.** Spotify keeps a chip with cover, title and play state at top left on every screen (Part B 1). **(proposal)** A mini-player chip in the top bar while music plays. Music does not outlive the app (`background-support="disable"`).
3. **Now playing.** Common layout: large cover, title, artist, progress bar, one button row. Spotify and Apple put Lyrics and Queue behind buttons. Plexamp adds a codec badge, stars and a loudness waveform seek bar (Part A 1.3). Tidal and Apple keep a calm, blurred-colour background from the cover.
4. **Lyrics on TV.** Spotify, Apple and Plex show timed lyrics: current line bright, others dim. Tidal has none on TV. Plex lyrics from LyricFind need Plex Pass on the server account. Local `.lrc` files: Pass not stated (Part A 2.3).
5. **Remote keys.** No platform defines ff/rw as next or previous track. Android TV and Fire TV: centre and play/pause toggle, left/right seek. Apple: left press restarts the song, right press goes to the next. Plex HTPC has `skip_previous`, `skip_next`, `seek_backward`, `seek_forward` as separate commands (Part A 2.3b). Jellyfin's web client already maps the Tizen codes for previous track (10232) and next track (10233). Samsung's own pattern (`samsung-tv-design-rules.md` sections 1.1 and 4): FF and RW seek 10 s, and `MediaTrackNext` and `MediaTrackPrevious` are only the long press of FF and RW on the basic remote. The Smart Remote has only Play/Pause. **(proposal)** FF and RW seek 10 s. The two track keys skip a track. On-screen Previous and Next buttons are required.
6. **Plain server (no Plex Pass).** Works per sources: browse, search, queue, ratings, scrobble, transcode. Gated: Track Radio, Album Radio, Sonically Similar, Sonic Adventure, Mixes for You, Mix Builders, Guest DJ, Sonic Sage, downloads, equaliser, LyricFind lyrics. Library Radio, Time Travel and other stations are likely free but not verified (Part A 5).
7. **Hide gated features by probing.** Read `ownerFeatures` and `myPlexSubscription` from `GET /` as a hint. Show a feature only when its backing call returns content (Part A 6).
8. **Design rules for the 10-foot screen.** Keep content out of the outer 5% of each edge. Body text at least 28 px at 1080p. Focus always visible. Back goes to the parent screen. Do not move focus without user input (Part B 7).
9. **Samsung rules.** See `project/music/samsung-tv-design-rules.md`. Samsung documents key codes, Back and Exit rules, the video player pattern, a 1920×1080 canvas and a 3 m viewing distance. It does not document a safe area, a minimum font size, a focus ring style or key repeat timing. Keep the 5% margin and 28 px text from the other vendors until tested on the NU7090.

## Feature sets

The sets use only what the sources confirm. "Calls" are Plex calls from Part A or `project/music/research.md`.

| Tier | Features | Calls | Plex Pass |
|---|---|---|---|
| MVP | Music tab; Artists, Albums, Playlists grids; artist page; album page; play album or track; now-playing with cover, progress, play/pause, previous, next, shuffle, repeat; client queue view; mini-player chip; search; Recently Added and Recently Played rows | `/library/sections/{id}/all?type=8\|9\|10`, `/library/metadata/{id}/children`, `/allLeaves`, `/hubs/sections/{id}`, `/hubs/search`, `/playlists`, `/:/timeline`, `/:/scrobble` | No |
| v2 | Ratings (stars); codec badge; timed lyrics from local `.lrc`; "Playing from" label; queue reorder and remove; sleep timer; filters and sort; A-Z jump; Recommended rows from hubs (Most played, More in genre, On This Day); Stations when the server lists them | `PUT /:/rate`, stream `streamType` 4, `/library/sections/{id}/filters`, `/firstCharacters`, `/hubs/sections/{id}`, station paths (observed in user logs only) | No (stations: not verified) |
| Gated | Track and Album Radio; Sonically Similar and Related; Sonic Adventure; Mixes for You; LyricFind lyrics; loudness waveform seek bar | `/library/metadata/{id}/nearest`, `/similar`, `/library/sections/{id}/computePath`, `/library/streams/{id}/levels` | Yes. Show only when the probe succeeds |
| Later or out | Guest DJ, Sonic Sage, Aural Fixations, downloads, equaliser, visualisers, gapless, Cast, phone remote | Not confirmed or not possible on Tizen 4 | Mostly yes |

## Open conflicts and gaps

- Plexamp's own endpoints for radio, mixes and Guest DJ are not in the public spec. Part A 9 lists 16 unverified items.
- The Plex spec lists `/:/timeline` as POST. `project/music/research.md` says GET. Test on the server.
- Loudness Leveling, Sweet Fades and visualisers are free in Plexamp per the 2023 blog and Pass per older pages (Part A 8).
- The YouTube Music screenshots date from 2020. The Amazon Music screenshots are marketing renders of an app not yet released on 2026-09-30.
- No official Plex TV screenshot of music playback exists. The Plex TV screens in `img/` show video libraries.
- No Samsung Tizen layout or key rules were researched.

---

# Part A: Plexamp, Plex app, Jellyfin, Finamp


Checked on 2026-11-24. Goal: inform a TV music tab in SamSUCKS (remote only, Chromium 56). This file does not repeat the playback calls in `project/music/research.md` (library paths, `/playQueues`, `/:/timeline`, transcode, codecs).

## How to read this file

- Every fact has a source key. The key table is below. A key with a path (for example `JW:src/...`) is a file in the official repo at the URL base given.
- Source trust levels:
  - **Plex official**: P1 to P8, P17 to P20, P22, P23 (support.plex.tv, plex.tv blog, plex.tv/plexamp).
  - **Plex staff on the forum**: P9 (chrisc), P10 (elan, Plex co-founder; later posts by aubrey.wodonga, role not verified), P12 (elan), P14 (tom80H, Plex Ninja moderator), P15 (BigWheel, Plex Employee; OttoKerner, moderator), P16 (elan).
  - **Community on the Plex forum (not Plex)**: P11 and P11b (author sekthree), P13 and P21 (PMS debug logs pasted by users). Treat as observation, not contract.
  - **Plex API spec**: `SPEC` = Plex Media Server OpenAPI 1.2.3 on developer.plex.tv, read offline through the `plex-api` skill (`op.mjs <operationId>`).
- "Not verified" means no primary source confirmed it. Section at the end lists them.
- Items marked **(inferred)** are my reading of an endpoint summary or screenshot. No source says it.

| Key | URL |
|---|---|
| SPEC | https://developer.plex.tv/pms/ (operationIds quoted in the text) |
| P1 | https://support.plex.tv/articles/sonic-analysis-music/ |
| P2 | https://support.plex.tv/articles/202526943-plex-free-vs-paid/ |
| P3 | https://support.plex.tv/articles/201751006-plex-pass-feature-overview/ |
| P4 | https://support.plex.tv/articles/215238778-automatic-lyrics-from-lyricfind/ |
| P4b | https://support.plex.tv/articles/215916117-adding-local-lyrics/ (sidecar lyric files) |
| P5 | https://support.plex.tv/articles/205744257-getting-started-with-plex-music/ |
| P6 | https://www.plex.tv/blog/free-bird-plexamp-spreads-its-wings-for-every-music-lover/ |
| P7 | https://www.plex.tv/plexamp/ |
| P8 | https://www.plex.tv/blog/plex-pro-week-24-my-plexamp-music-journey/ |
| P9 | https://forums.plex.tv/t/plexamp-frequently-asked-questions/217457 (chrisc, 2017-12-13, Plexamp 1.x) |
| P10 | https://forums.plex.tv/t/plexamp-release-notes/221280 (post number given where it matters) |
| P11 | https://forums.plex.tv/t/how-to-plexamp-4-6-1/577024 (community, playback) |
| P11b | https://forums.plex.tv/t/how-to-plexamp-4-6-1-settings/724870 (community, settings) |
| P12 | https://forums.plex.tv/t/bug-plexamp-sonic-stations-do-not-work-with-library-restrictions/828138 |
| P13 | https://forums.plex.tv/t/plexamp-couldnt-start-playback/656577 (posts 9, 13, 16: user-pasted PMS logs, 2020) |
| P14 | https://forums.plex.tv/t/sonic-adventure-not-available-in-plex-amp/927156 |
| P15 | https://forums.plex.tv/t/sonic-sage-dj-friendganger-greyed-out-on-plex-pass-lifetime/934352 |
| P16 | https://forums.plex.tv/t/plexamp-v4-50-3-ready-or-not/942338 (elan, 2026-09-01) |
| P17 | https://support.plex.tv/articles/navigating-the-big-screen-apps/ |
| P18 | https://support.plex.tv/articles/customizing-the-apps/ |
| P19 | https://support.plex.tv/articles/205671108-media-playback/ (Plex for iOS) |
| P20 | https://support.plex.tv/articles/202188298-play-queues/ |
| P21 | https://forums.plex.tv/t/library-and-time-travel-radio-not-working/320044 (user PMS log, 2018) |
| P22 | https://support.plex.tv/articles/plex-htpc-input-maps/ |
| P23 | https://support.plex.tv/articles/201697383-why-is-plex-using-my-cpu/ |
| J1 | https://jellyfin.org/docs/general/server/media/music/ |
| J2 | https://jellyfin.org/docs/general/clients/ |
| JW | https://github.com/jellyfin/jellyfin-web (branch `master`; file paths given) |
| JT | https://github.com/jellyfin/jellyfin-tizen (README) |
| JA | https://api.jellyfin.org/openapi/jellyfin-openapi-stable.json (Jellyfin OpenAPI, `info.version` 12.4.0) |
| JU | https://github.com/jellyfin/jellyfin-ux/tree/master/branding/android/tv/fastlane/tvScreenshots |
| F1 | https://github.com/jmshrv/finamp (README; the project now lives at https://github.com/finamp-app/finamp) |
| F2 | https://github.com/finamp-app/finamp/releases/tag/1.0.1 (stable release notes, 2026-10-11) |
| F3 | https://github.com/finamp-app/finamp/blob/redesign/fastlane/metadata/android/en-US/full_description.txt |
| F4 | https://github.com/finamp-app/finamp/blob/redesign/lib/models/finamp_models.dart (`enum RadioMode`) |

## 1. Plexamp

Platforms: iOS, Android, macOS, Windows, Linux (P6, P16). No TV platform is listed anywhere. Plexamp needs a Plex Media Server for personal music (P7).

### 1.1 Navigation model

| Item | Fact | Source |
|---|---|---|
| Original idea | Not a grid browser. Search plus "discovery" lists. First version had no grid of artists or albums. | P9 |
| Mobile tabs | Five bottom tabs (icons in screenshots): Home, Library, Search, Downloads, Settings. A mini player sits above the tabs. | `plexamp-home-mixes.png`, `plexamp-home-stations.png`; P11 names the Search and Downloads tabs |
| Android Auto menu | Home, Library, Charts, Downloads. | P11 (community) |
| Library sections | Artists, Albums, Compilations, Tracks, Artist Collections, Genres, Styles, Moods, Record Labels, Folders, Playlists. | P11 (community) |
| Library list actions | Menu on lists: Filter, Play, Shuffle, Add to Playlist, Download. List or grid view. | P11 (community) |
| Filters | Filters on Artists, Albums, Tracks. Rules with Match All or Match Any, and groups. | P11 (community); `plexamp-smart-playlist-filter.png` |
| Alpha jump | Not found for Plexamp. | Not verified |
| Source picker | Switch server and music library. Offline switch in the source picker (2026-09 rebuild). | P9 (Source selector), P16 |
| Pins | Pin albums, artists, playlists, stations, genres, styles, moods, labels, collections to the top of Home. Syncs across devices. Beta in 2026-11. | P10 posts 154 and 155 |
| Global keys (desktop) | space play/pause; `l` lyrics; `esc` closes lyrics, queue, discovery; `/` visualiser on or off; `,` and `.` previous or next visualiser; media keys; global rating keys 0 to 5. | P9 (Plexamp 1.x FAQ; may have changed) |
| Remote or D-pad mapping | Plexamp has no TV app and no D-pad document. | Not verified |

### 1.2 Home layout

| Row (hub) | What it shows | Source |
|---|---|---|
| Stations | Tiles: Artist Mix Builder, Album Mix Builder, Library Radio, Time Travel Radio, Random Album Radio, Discovery Radio, Style (or Genre) Radio, Mood Radio, Decade Radio. Sonic Adventure used to be here; now in the Search tab. | `plexamp-home-stations.png`; P11; P14 |
| Mixes for You | Mixes built from albums on heavy rotation, plus similar albums. Needs sonic analysis. | P1; `plexamp-home-mixes.png` |
| Recent Plays and History | Recent Plays records how playback started (artist, radio, mix, playlist). History lists each track. | P11 (community) |
| Recent Playlists | Playlist cards. | `plexamp-home-customisation.png` |
| On This Day | An album released on this date in a past year, with age, year and star rating. | P7, P8, `plexamp-home-customisation.png` |
| Recently Added | Album carousel. | `plexamp-home-mixes.png` |
| More hubs | Haven't played in (period), More in (genre), Top Albums from (period), Most Played in (month), More from (record label), Artists on Tour, New Releases on TIDAL. | `plexamp-home-customisation.png`; P11 |
| Customisation | Show, hide and reorder rows per source. Custom hubs allowed (4.7.0). Carousels hold at most 250 items. | P8, P10 (4.7.0 post and an earlier post), `plexamp-home-customisation.png` |
| Aural Fixations | Personal charts (Top Artists, Top Albums by month or season, Best Of). Lives in the Search tab. Needs the hemisphere setting for seasons. | P11b; `plexamp-aural-fixations.png`; P6 |

### 1.3 Now-playing screen

| Part | Fact | Source |
|---|---|---|
| Art | Large cover. Tap toggles art and visualiser. Swipe the centre to change visualiser. | P11 (community); `plexamp-now-playing.png`, `plexamp-visualizer.png` |
| Text | Title, artist, album and year. A badge with the codec (FLAC in the screenshot) and a pair of numbers (the shot shows "44/16"; I read it as 44.1 kHz and 16 bit **(inferred)**). | `plexamp-now-playing.png`; P11b ("Show Codec and Rating", "Show Album year") |
| Seek bar | Waveform ("seekprint") drawn from server loudness data. No waveform means the server has no loudness data for the track. | P9; P11 |
| Rating | Stars on the screen. Settings choose one star, five stars, or five stars with halves. | P11b; `plexamp-now-playing.png` |
| Transport | Previous, play/pause, next. Optional skip back and forward (10, 15, 30, 45 s), playback speed 0.5x to 2x, volume control. | P11b |
| Bottom row | Queue, a menu, shuffle, repeat, cast. | `plexamp-now-playing.png` |
| Menu | Add to playlist, go to album, go to artist, lyrics, rate, sleep timer, visualiser pick. | P11 (community); P10 ("Visualizer selection item on the player popup menu") |
| Tabs under the player | BACK TO, UP NEXT, RELATED. | `plexamp-track-radio-up-next.png` (from P1) |
| Colour | UltraBlur: background colours taken from the cover. Four themes: Dark, Light, Black, White. | P7; P8; P11b |
| Signal Path | Tap the light by the codec to see each step from file to speaker. | P10 post 151 (beta, 2026-11-15) |
| Lyrics | Timed lyrics highlight the current line. Tap a line to seek. Fade at top and bottom. | P4; P11; P10 post 150 |
| Visualisers | "Over a dozen". Soundprint needs server loudness data. | P7; P9; P11b |

### 1.4 Queue handling

| Behaviour | Source |
|---|---|
| Plexamp builds server play queues with `POST /playQueues` (log below). The client keeps a window of the queue and pre-caches upcoming tracks. | P13 (log); P11b (caching) |
| Remove an item: swipe left. Reorder: long-press and drag. | P11 (community) |
| Play Next puts an item after the current one. Add to Up Next puts it at the end of items you added. Starting from a track queues the rest of its album implicitly; starting from an album queues it explicitly. | P20 (Plex-wide rule) |
| Repeat: off, all, one. Long-press Next: skip to the next album. Long-press Play: stop and clear the queue. | P11 (community) |
| Autoplay: when the queue ends, a card at the bottom offers what to add: Next Album, Silence, Artists Radio, Similar Artists, Decades Radio, Library Radio. Later: Track Radio mode, Similar Album card, DJ selections. Setting: Settings, Playback, Autoplay (Enabled, Album Direction, Add to Recent Plays). | P11; P10 (several posts); `plexamp-autoplay-settings.png` |
| Related tracks: a list of similar tracks. A plus button adds one to the end of the queue. More and Reset buttons. | P11 (community); P1 |
| Sleep timer: 5 minute steps and "end of album". It pauses the queue and keeps it. | P10 (posts on Sleep timer); P11 (community) |
| Remote control and cast: send playback to another Plexamp or a Cast device. | P9; P11 |

### 1.5 Library browse and search

| Need | Fact | Source |
|---|---|---|
| Artists, albums, tracks, genres, styles, moods, labels, folders, playlists | See 1.1. The server paths are in section 4. | P11; SPEC |
| Sort and filter | Filters as in 1.1. | P11 |
| Artist page | Albums split by type (albums, singles and EPs, live, soundtracks, compilations, demos, remixes). Popular tracks marked with a flame. Similar artists. Artist radio. | P7 ("Album Types"); P10 post 146; P11b |
| Search | Search tab. First view shows Aural Fixations and Recent Searches. Tap the Search tab again to focus the box. "Search All Libraries" setting. Results include collections on newer servers. | P11; P11b; P10 |
| Server call | `GET /hubs/search?query=&sectionId=&limit=` (SPEC `hubsGetSearch`). It is called as the user types and returns hubs split by type. | SPEC |

### 1.6 Radio and mixes (UX)

| Item | What the user sees | Source |
|---|---|---|
| Library Radio | A tour of the collection by popularity and ratings. | P9 |
| Time Travel Radio | Starts at the oldest tracks and moves toward recent ones. | P9 |
| Artist Radio | From an artist page. Plays the artist and similar artists, then similar-to-similar. Settings: Include External Media, Degrees of separation (1, 3, unlimited). | P9; P11b |
| Random Album Radio, Discovery Radio, Style/Genre, Mood, Decade | Station tiles. Style Radio becomes Genre Radio when the library "Genres" setting is "Embedded Tags". | P11 (community); P10 |
| Radios use | Last.fm popularity, your star ratings, time since last played. | P11 (community; quotes a forum user) |
| Mix Builders | Pick artists (or albums) with a search box and avatars; the app builds a mix. | P6; `plexamp-artist-mix-builder.png` |
| Sonic Adventure | Pick seed tracks; the app builds a path between them. | P6; `plexamp-sonic-adventure.png` |
| Guest DJ | A DJ takes over the queue. Named DJs: Groupie (same artist), Contempo (same era), Doppelganger (closest sonic twin from TIDAL), FriendGanger (tracks from servers shared with you). | P6; P8; P10 (4.6.0, 4.10); P15 |
| Sonic Sage | Describe what you want; an OpenAI model suggests tracks; the app matches them to your library. | P6; P10 (4.7.x) |

### 1.7 Ratings, settings, visuals

| Area | Fact | Source |
|---|---|---|
| Ratings | One star, five stars, five stars with halves. A thumb ("tri-state") mode exists. Ratings feed radios and the "Fresh" and "Tracks" smart playlists. Offline ratings sync back. | P11b; P10; P11 |
| Settings groups | Account, Source, Experience (Appearance and behaviour), Playback ("Make your ears happy"), Downloads, Advanced. | `plexamp-autoplay-settings.png`; P11b |
| Appearance | Theme, Background Style (Flat, Smooth, UltraBlur), Colorize Player Elements, Show Codec and Rating, Show Volume Control, Side by Side Layout (queue next to player), Show Album Year, Grid size, Font size, Aural Fixations options, rating system. | P11b |
| Playback | Audio Output, Loudness Leveling, Sweet Fades (longest fade 5 to 30 s), Equalizer (10 bands, preamp, limiter, per-output presets, AutoEQ presets for thousands of headphones), Radio, Autoplay, Music Quality and conversion bitrate. | P11b; P8; P10 posts 146 and others |
| Downloads | Quality, Prefer Downloaded Media (Always or Never), Refresh Downloads. A download is limited to between 30 minutes and 24 hours in the 4.6 how-to; raised to 72 hours per item in 4.10. | P11b; P11; P10 (4.10 post) |
| Advanced | Player name, remote control on or off, caching (tracks to pre-load, cache size, speed), "Show Full Screen Player", "Search All Libraries", "Sync Recent Plays". | P11b |
| Visualisers | Many, GPU-based, per-track colour. Choice from the player menu. Free per the 2023 blog. | P10; P6 |

## 2. Plex app (non-Plexamp): music views

Plexamp is the music app. The Plex app also plays music, and Plex lists it for TVs (P17). Official documentation of its music screens is thin.

### 2.1 Big-screen apps (the TV model)

| Item | Fact | Source |
|---|---|---|
| Platforms with one interface | Fire TV, Android TV, Apple TV, PlayStation, Plex HTPC, Smart TV supported models, Xbox. | P17 |
| Navigation | Left sidebar from the screen edge. Sources (libraries) are listed; the user can pin, unpin and reorder them. A Music source appears in the sidebar. | P17; P18; `plex-bigscreen-home.png` |
| Per-source tabs | Recommended, Library, Collections, Playlists, Categories. Default is Recommended. An app setting remembers the last tab per source. | P17; `plex-bigscreen-library.png` |
| Categories tab | Genre categories. **Needs Plex Pass on the viewing account** for personal libraries. | P17 |
| Music recommended rows | Examples: Most played in May, More by Journey, Top Albums from 2005, Artists on Tour. The server admin picks which rows show per library ("Manage Recommendations"). | P17 |
| Music library tab | Filter and sort controls at the top. Change view between Artists, Albums, Tracks or Folder. | P17 |
| Home | "Recently Added" row includes music. Home order follows the sidebar order. | P17; P18 |
| Remote buttons | Sidebar reorder uses a ... menu then arrows, then the select button. | P18 |
| Now-playing screen on TV | Not documented. | Not verified |

### 2.2 Music playback screen (Plex for iOS document; use as a feature list only)

| Control | Source |
|---|---|
| Jump back 10 s, previous, play/pause, next, jump forward 30 s | P19 |
| Playback speed 0.5x to 2x, repeat (one, all, off) | P19 |
| Volume Leveling (Plex Pass), Sweet Fades (Plex Pass; not used when an album is started as an album), Visualizer (Plex Pass; Soundprint needs loudness data) | P19 |
| Cast, play queue (jump, rearrange), go to artist, go to album, add to playlist, sync, rate stars | P19 |
| Mini player, swipe to change track | P19 |

### 2.3 Lyrics on TVs

- Plex lists "Smart TVs", Roku, Android and Fire TV, iOS, PlayStation, Xbox One, HTPC and Plex Web as apps that show lyrics. A Lyrics button shows when the track has lyrics. Timed lyrics highlight the current line. (P4)
- LyricFind lyrics need a Plex Pass on the server account and an internet connection. They are licensed by country. (P4)
- Local sidecar files `.lrc` (timed) and `.txt` (plain) beside the track also work. Lyrics embedded in tags are not supported. (P4b)
- 10-foot lyrics layout: cover and title left, lyric lines right, a "1 of 2" selector between lyric sources. See `plex-htpc-lyrics.png` (P4 page image).

### 2.3b Remote key vocabulary (Plex HTPC)

Commands that an input map can bind: back, down, enter, exit, home, info, left, right, search, play, pause, play_pause, stop, next_pivot_tab, previous_pivot_tab, seek_backward (10 s), seek_forward (10 s), skip_previous, skip_next, increase_volume, decrease_volume, jump+{letter}. (P22)

## 3. Jellyfin (web and TV)

Jellyfin clients: the web client (also used for TVs), Android TV (native), and a Tizen build that wraps the web client (JT). The TV web layout is a layout mode named `tv` (`JW:src/constants/layoutMode.ts`).

| Area | Fact | Source |
|---|---|---|
| Music library layout | Server expects one folder per album. Disc folders optional. Embedded tags win. | J1 |
| Library tabs (web) | Tab definitions in the modern app: Albums, Suggestions, Album Artists, Artists, Playlists, Songs, Genres, Collections (ids 0 to 7; the display order on screen is not verified). | `JW:src/apps/modern/features/libraries/constants/views/music.ts` |
| Suggestions tab | Rows: Latest Music, Recently Played, Frequently Played, then favourite artists, albums, songs. Recent and frequent rows start an Instant Mix when you act on a tile. | `JW:src/apps/legacy/controllers/music/music.html`; `JW:src/apps/legacy/controllers/music/musicrecommended.js` |
| List controls | Albums and Songs tabs: Play All, Shuffle, view, sort, filter, A-Z picker. Artists tabs: view and filter. Songs: single list. Playlists tab: new playlist button. | `JW:src/apps/modern/features/libraries/constants/views/music.ts` |
| Home | Library tiles or buttons, Continue Watching, Next Up, Latest per library. No music-specific home row type found. TV layout allows 11 sections, others 10. | `JW:src/components/homesections/homesections.js` |
| Now-playing bar | Bar at the bottom: art, text, position slider, previous, play/pause, stop, next, mute and volume (hidden when the device has physical volume control), AirPlay, Lyrics (hidden until lyrics exist), repeat, shuffle, favourite, "more" menu. | `JW:src/components/nowPlayingBar/nowPlayingBar.js` |
| Full now-playing page | Cover, title, song, album, artist, time slider, repeat, rewind 10 s, previous, play/pause, stop, next, forward 30 s, shuffle, lyrics, favourite. A queue list below. A collapsible on-screen remote (arrows, OK, back, home, search, menu). | `JW:src/apps/legacy/controllers/playback/queue/index.html` |
| Queue | The client keeps the queue in a client-side manager. The queue list on the now-playing page was not read in detail. Reorder and remove controls: Not verified. | `JW:src/components/playback/playqueuemanager.js`; `JW:src/apps/legacy/controllers/playback/queue/index.js` |
| Lyrics | Sidecar `.lrc`, `.elrc`, `.txt` with the track name. Synced lyrics: click a line to seek. Separate lyric page. `GET /Audio/{itemId}/Lyrics`. | J1; `JW:src/apps/legacy/controllers/lyrics.html`; JA |
| Mixes | "Instant Mix" from song, album, artist, genre, playlist or item: `GET /Songs/{id}/InstantMix`, `/Albums/{id}/InstantMix`, `/Artists/{id}/InstantMix`, `/MusicGenres/{name}/InstantMix`, `/Playlists/{id}/InstantMix`, `/Items/{id}/InstantMix` (params `userId`, `limit`, `fields`, image options). | JA |
| Similar | `GET /Albums/{id}/Similar`, `/Artists/{id}/Similar`, `/Items/{id}/Similar`. | JA |
| Search | `GET /Search/Hints` with `searchTerm`, `includeArtists`, `includeMedia`, `includeItemTypes`. | JA |
| Ratings | Favourite on or off: `POST` and `DELETE /UserFavoriteItems/{id}`. Like or dislike: `POST /UserItems/{id}/Rating?likes=`. No stars. | JA |
| Playback report | `POST /Sessions/Playing`, `/Sessions/Playing/Progress`, `/Sessions/Playing/Stopped`. | JA |
| Audio stream | `GET /Audio/{id}/universal` with `container`, `audioCodec`, `maxStreamingBitrate`, `transcodingContainer`, `transcodingProtocol`, `startTimeTicks` and more. | JA |
| Settings | Music quality (internet) and audio normalisation exist in the web playback settings. | `JW:src/components/playbackSettings/playbackSettings.template.html` |
| Visualiser, EQ, sleep timer, crossfade | Not found in the web client source tree (file names searched). | Not verified |
| Key handling (TV) | Web key map includes Tizen codes: 10009 Back, 412 Rewind, 413 Stop, 415 Play, 417 Fast Forward, 10232 Previous track, 10233 Next track, 10252 Play/Pause. WebOS: 461 Back. Commands: up, down, left, right, select, back, home, settings, next, previous, nexttrack, previoustrack. | `JW:src/scripts/keyboardNavigation.js`; `JW:src/scripts/inputManager.js` |
| Screenshot | Android TV home has a Music tile in "My Media". No official music-specific screenshots found. | `jellyfin-androidtv-home.png` (JU) |

## 4. Finamp (Jellyfin music player; Android, iOS, desktop; no TV)

| Area | Fact | Source |
|---|---|---|
| Navigation | Main screen is tabs. A Home tab can be hidden or reordered. Tabs: Home, Albums, Artists, Playlists, Tracks (the home screenshot shows these). Grid or list per tab. | F2; `finamp-home.png` |
| Home quick actions | Shuffle Tracks, Random Favorite, Previous Queue, Surprise Me. Rows: Newly Added Albums, Favorite Tracks, Favorite Albums. | `finamp-home.png` |
| Player | "Playing From" label, cover, title, artist, favourite heart, album line, a line with play count, local or stream, codec and bitrate, loudness gain. Seek bar. Shuffle, previous, play/pause, next, loop. Buttons: Output, Queue, Lyrics. | `finamp-player.png` |
| Queue | Previous Tracks, current, Next Up (with "Clear Next Up"), then the regular queue with "Playing from X" and remaining time. Reorder handles, per-track favourite and menu, shuffle, loop. Auto-restore on start and a list of past queues. | `finamp-queue.png`; F2; F1 |
| Lyrics | Time-synced, word-by-word highlight. Needs Jellyfin 10.9 or newer. | F2; F3; F1 |
| Radio mode | Endless similar tracks. Five modes: `similar`, `continuous`, `albumMix`, `reshuffle`, `random` (enum names). Optional AudioMuse plugin on the server adds sonic similarity. | F2; F3; F4 |
| Instant Mix | Artists, albums, genres, playlists. Code calls the Jellyfin InstantMix endpoint. | F2; `lib/services/audio_service_helper.dart` in the Finamp repo |
| Search | Not described in the sources read. | Not verified |
| Ratings | Favourites only (heart). Playback reporting plugin supported. | `finamp-player.png`; F1 |
| Settings | Transcoding choice (AAC, Opus, Vorbis, FLAC), volume normalisation (ReplayGain), fade in and out, sleep timer, playback speed, audio output menu, gapless, AMOLED theme, adaptive colours, offline mode, downloads. | F2; F3 |
| Visualiser, EQ | Not found in F1 to F3. | Not verified |
| Remote or D-pad | Not documented. No TV build. Remote control from other clients ("Play On"). | F2 |

## 5. Plexamp feature table (API and gating)

Legend. **Plain server** = a Plex Media Server music library with no Plex Pass on the server account. "Needs Pass" says what the sources state; "Not stated" means no primary source says so. Endpoints marked **observed** come from PMS debug logs that users pasted on the Plex forum (P13, P21). They are not in the official spec.

Base calls used by many rows (from `SPEC`):

- `GET /hubs/sections/{sectionId}` (`hubsGetSection`): home hubs of one section. Params `count`, `onlyTransient`. Observed extra params for music: `includeStations=1`, `includeStationDirectories=1`, `includeLibraryPlaylists=1`, `excludeElements`, `excludeFields`, `includeFields=thumbBlurHash`, `includeExternalMetadata=1`; hub id `music.stations.{sectionId}` (P13 post 9).
- `POST /playQueues?type=audio&uri=...` (`playQueuePostSlash`): params `uri` or `playlistID`, `type`, `key`, `shuffle`, `repeat`, `continuous`. Plexamp also sends `includeLoudnessRamps=1` (observed, P13).
- `PUT /:/rate?identifier=com.plexapp.plugins.library&key={ratingKey}&rating=` (`putRate`).

| Feature | What it does | Plex endpoint | Needs Plex Pass or sonic analysis | Plain server? |
|---|---|---|---|---|
| Browse artists, albums, tracks, genres, playlists | Library grids and lists | `GET /library/sections/{id}/all?type=8\|9\|10`, `/albums`, `/firstCharacters`, `/filters`, `/sorts`; `GET /playlists`; paths in `project/music/research.md` (SPEC) | No Pass stated. Plex Pass only for the Categories tab in big-screen apps (P17) | Yes, Not verified on a Pass-less server |
| Search | Type-ahead search by hubs | `GET /hubs/search` (SPEC) | No | Yes |
| Library Radio | Random tour weighted by popularity and rating | Station key `/library/sections/{id}/stations/{n}` then `POST /playQueues` with `uri=server://{machineId}/com.plexapp.plugins.library/library/sections/{id}/stations/{n}?includeSharedContent=0&maxDegreesOfSeparation=-1` (observed, P13). Which `{n}` is which radio: Not verified | P6 lists "Smart playlists & stations" in free Plexamp. Server builds stations in scheduled tasks (user report, P13 post 13) | Likely yes. Not verified |
| Time Travel Radio | Oldest to newest | Same station path (observed, P13; P21 shows `stations/1` and `stations/2` for Library and Time Travel; mapping Not verified) | Same as above | Likely yes. Not verified |
| Random Album Radio | Whole albums at random | Station path (observed) | Same | Likely yes. Not verified |
| Style, Genre, Mood, Decade radio | Tag stations | `GET /library/sections/{id}/stations/mood` lists stations; play with `POST /playQueues` and `uri=.../stations/7/{tagId}?...` (observed, P13 posts 9 and 16; `7` seen for tag stations). User reports some modes returned zero tracks until server tasks ran (P13) | Not stated | Not verified |
| Artist Radio | Artist plus similar artists | Not found in spec or logs. Possibly a station path or `/library/metadata/{id}/similar` (SPEC) **(inferred)** | Not stated. Free list names only "stations" (P6) | Not verified |
| Track Radio, Album Radio | Radio from a track or album by sound | Not found. Candidate data calls: `GET /library/metadata/{id}/nearest` (`libraryMetadataGetNearest`: params `limit`, `maxDistance`, `excludeParentID`, `excludeGrandparentID`) and `GET /library/sections/{id}/nearest` (`values`, `limit`, `maxDistance`) **(inferred)**. Plexamp's real call: Not verified | **Plex Pass on server admin and sonic analysis** (P1; P2 names Track and Album Radio as Pass) | **No** |
| Sonically similar artists, albums, tracks ("Related") | Related lists | `GET /library/metadata/{id}/similar` (`count`), `GET /library/metadata/{id}/nearest`, `GET /hubs/metadata/{id}/related` (SPEC) **(inferred)**. Release notes show the distance value in "Sonically similar" related tracks (P10 post with 'Show distance') | Pass and sonic analysis (P1; P6 lists "Sonically similar artists/tracks/albums" as Pass) | **No** |
| Sonic Adventure | Path of similar tracks from seed to seed | `GET /library/sections/{id}/computePath?startID=&endID=&count=&maxDistance=` (`librarySectionGetComputePath`, "Similar tracks to transition from one to another") **(inferred match)** | Pass and sonic analysis (P6: "With a sonic-enabled server"). Disabled for restricted Home users (P12). Error shown if tracks are not analysed (P10) | **No** |
| Mix Builders (artist, album) | Mix from chosen artists or albums | Not found. Likely a station or play queue built from picks. Not verified | Pass (P6). Mix builders were to be made available to restricted users later (P12) | **No** |
| Mixes for You | Clustered mixes from your recent plays | A hub in the section hubs **(inferred)**; id Not verified | Pass and sonic analysis (P1) | **No** |
| Guest DJ | A DJ adds tracks to your queue | Not found. Needs PMS 1.29.2.6253 or newer (P10, 4.5.0). Queue edits would use `PUT /playQueues/{id}` **(inferred)** | Pass (P6). "Some DJs require a sonic-enabled server" (P6). Doppelganger also needs TIDAL and sonic analysis (P10, 4.10). FriendGanger needs a shared server (P15). Most modes off for restricted users (P12) | **No** |
| Sonic Sage | Text prompt to playlist | Calls OpenAI with the user's API key from the client (P6, P10). Matching to library: Not verified | Pass (P2, P6) plus OpenAI key. Not in Plex Web (P15). Few results without a streaming catalogue (P10 4.7.3, P15) | **No** |
| Smart playlists | Auto playlists (All Music, Fresh, Tracks, Recently Added, Recently Played) | Playlists API: `POST /playlists`, `GET /playlists/{id}/items`, generators `GET /playlists/{id}/generators` (SPEC). Plexamp creates them on the server (P11) | Free list names "Smart playlists & stations" (P6) | Likely yes. Not verified |
| Aural Fixations | Personal charts | Not found. Data likely from play history; Not verified | Pass (P6) | **No** |
| On This Day, Top Albums from, More in genre and other hubs | Home rows | `GET /hubs/sections/{id}` (SPEC; hub ids Not verified) | Not stated | Not verified |
| Queue | Up Next list, reorder, remove | `POST /playQueues`, `GET /playQueues/{id}?own=1&window=&center=&includeBefore=&includeAfter=`, `PUT /playQueues/{id}` (add), `PUT /playQueues/{id}/items/{itemId}/move`, `DELETE /playQueues/{id}/items/{itemId}`, `DELETE /playQueues/{id}/items`, `PUT .../shuffle`, `PUT .../unshuffle`, `PUT .../reset` (SPEC) | No | Yes (P20; core PMS) |
| Lyrics | Timed or plain lyrics | Lyrics are a stream with `streamType` 4 (SPEC `stream`: "4 for lyrics"). Fetch call: `GET /library/streams/{streamId}.{ext}` is documented for subtitles only; for lyrics Not verified. Server flags `transcoderLyrics` and owner feature `lyrics` (SPEC example) | LyricFind: Pass on server account (P4). Local `.lrc` and `.txt` files: Pass not stated (P4b) | Local files: probably yes. LyricFind: **No** |
| Ratings | Stars, half stars, thumbs | `PUT /:/rate` (`putRate`): `identifier`, `key`, `rating`, `ratedAt`. Value range is not in the spec | No | Yes. Scale Not verified |
| Mark played, history | Plays and Recent Plays | `PUT /:/scrobble`, `POST /:/timeline` (SPEC; note: the spec lists timeline as POST, the repo notes say GET) | No | Yes |
| Downloads | Offline copies, refreshed smart playlists | Spec has `POST /downloadQueue` and `/downloadQueue/{id}/items` (SPEC). That Plexamp uses it: Not verified. Server flags `sync`, `allowSync` | **Pass** (P6) | **No** |
| Loudness Leveling, Sweet Fades | Level volume, smart crossfade | Server analysis `PUT /library/metadata/{ids}/analyzeLoudness` (`force`, `manual`); data `GET /library/streams/{streamId}/levels` (JSON, one value per 100 ms, `subsample`) and `/loudness`. 404 when the server has no loudness feature (SPEC). Plexamp requests `includeLoudnessRamps=1` on queues (observed) | Loudness analysis is for Pass subscribers (P23). Features: free in Plexamp per 2023 blog (P6); Pass per older pages (P5, P19). Conflict, see section 8 | Analysis: **No** (P23) |
| Gapless, pre-cache, crossfade timing | Playback engine | Client only. Plexamp pre-caches full tracks ahead (P11, P11b) | Free (P6) | Yes |
| Sleep timer | Pause after N minutes or end of album | None (client only) (P10, P11) | Not stated | Yes |
| Equaliser | 10-band EQ, AutoEQ presets | None (client only) (P8, P10) | Pass (P6) | Not applicable on server |
| Visualisers, UltraBlur | Visuals | None (client only). Soundprint reads loudness data (P9) | Free (P6). Pass in older pages (P5, P19). Conflict | Client feature; Soundprint needs analysed tracks |
| Transcode and quality | Convert for bandwidth | `GET /{transcodeType}/:/transcode/universal/decision` and `start.*` (SPEC; `transcodeType` for audio: see `project/music/research.md`) | No | Yes |
| Cast and remote control | Send to another player | Plex Companion (not in spec) | No | Not verified |
| Pins on Home | Pin items, synced across devices | Not found. Sync target Not verified | Not stated | Not verified |

## 6. Server capability detection

What a client can read so it hides gated features. All fields below are in the spec unless noted.

### 6.1 `GET /` (`getSlash`) and `GET /media/providers` (`getMediaProviders`)

Both return the same server `MediaContainer` fields. Send `Accept: application/json`.

| Field | Type | Use for music | Source |
|---|---|---|---|
| `version` | string | Gate by version. Guest DJ needs 1.29.2.6253 or newer (P10, 4.5.0). Sonic analysis needs 1.24.0 or newer (P1). | SPEC; P1; P10 |
| `myPlexSubscription` | boolean | Whether the server owner has a Plex Pass. Spec gives no definition. Reading it as "owner has Plex Pass" is **(inferred)**. | SPEC |
| `ownerFeatures` | string, comma list | "Features enabled for the server owner". The spec example for a Pass server holds music items: `loudness`, `lyrics`, `music-analysis`, `premium_music_metadata`, `radio`, `shared-radio`, `sync`, `pass`. The list is an example, not a contract. Behaviour on a server without Pass: Not verified. | SPEC |
| `musicAnalysis` | integer | Spec example `2`. Meaning of values: not documented. Not verified. | SPEC |
| `transcoderAudio`, `transcoderLyrics` | boolean | Server can transcode audio and lyrics. | SPEC |
| `sync`, `allowSync` | boolean | Downloads or sync allowed. | SPEC |
| `multiuser`, `machineIdentifier`, `friendlyName`, `hubSearch` | misc | Server id for `server://{machineIdentifier}/...` URIs; hub search present. | SPEC |

### 6.2 Other places to look

| Signal | How | Source |
|---|---|---|
| Music sections | `GET /library/sections/all`; section `type` is `artist`. | SPEC; `project/music/research.md` |
| Per-section detail | `GET /library/sections/{id}?includeDetails=1`. | SPEC guide `media-providers` |
| Sonic analysis library option | Set in Plex Web: Edit Library, Advanced, "Sonic Analysis". Server setting: "Analyze audio tracks for sonic features" (never, scheduled, scheduled and on add). Their preference ids: Not verified. `GET /:/prefs` and `GET /library/sections/{id}/prefs` exist (SPEC). | P1; SPEC |
| Track was analysed | `includeOptionalElements=musicAnalysis` on metadata adds a `musicAnalysis` value to a track. The `nearest` call takes it as `values` ("typically obtained from the `musicAnalysis` of a track"). A track without it is probably not analysed **(inferred)**. | SPEC guide `response-customization`; `librarySectionGetNearest` |
| Loudness available | `GET /library/streams/{id}/levels` returns 404 "when the loudness feature is not available on this PMS". | SPEC |
| Stations present | Check that the section hubs include `music.stations.{sectionId}` and that the station list is not empty. Hub id seen in logs only. | P13 (observed) |
| Sonic analysis progress | Plex Web "Activity" shows albums left. Not in the spec. A full pass over the whole library must finish before the features work. | P1 |
| Restricted Home users | Labels restrictions remove stations, Sonic Adventure and most Guest DJ modes. The `restricted` flag comes from plex.tv Home users (see repo notes). Plex staff statement: "Sonic Adventure doesn't take into account labels/restrictions so it will continue to be disabled for accounts so restricted". | P12 |
| Account has Plex Pass | plex.tv `GET /api/v2/user` is documented only for token checks (200 or 401). Fields for subscription: Not verified. | SPEC guide `authenticating-with-plex` |
| Who must hold the Pass | Sonic analysis: server admin account (P1). LyricFind: server account (P4). Categories tab: viewing account (P17). Plexamp premium features: P2 says "Plex Pass" without saying whose. Not verified. | P1; P4; P17; P2 |
| Hardware and OS limits | Sonic analysis runs on Windows, macOS and Linux x86-64 (and Apple M1), not on ARM or FreeBSD. | P1 |

Suggested rule for the app **(my reading, not from a source)**: show a feature only when the call that backs it answers with content. For example, hide Stations when the hubs have no `music.stations.*`; hide sonic rows when `nearest` returns nothing or the track has no `musicAnalysis`. Use `ownerFeatures` and `myPlexSubscription` as a hint to skip the probe, not as the only test.

## 7. Image list

All files are in `/Users/chriswharton/code/samsucks/project/music/img/`. All checked with `file`: PNG, none run. Largest is 1.2 MB. Other files in that folder (spotify, tidal, youtube-music) came from another task and are not listed here.

| File | Source page | Image URL |
|---|---|---|
| plexamp-now-playing.png | https://www.plex.tv/blog/free-bird-plexamp-spreads-its-wings-for-every-music-lover/ | https://www.plex.tv/wp-content/uploads/2023/07/Screenshot_20230718-105952.png |
| plexamp-visualizer.png | same | https://www.plex.tv/wp-content/uploads/2023/07/Screenshot_20230718-104721.png |
| plexamp-library-albums.png | same | https://www.plex.tv/wp-content/uploads/2023/07/Screenshot_20230718-110403.png |
| plexamp-album.png | same | https://www.plex.tv/wp-content/uploads/2023/07/Screenshot_20230718-110614.png |
| plexamp-home-stations.png | same | https://www.plex.tv/wp-content/uploads/2023/07/Stations-1.png |
| plexamp-home-mixes.png | same | https://www.plex.tv/wp-content/uploads/2023/07/Screenshot_20230718-104621.png |
| plexamp-aural-fixations.png | same | https://www.plex.tv/wp-content/uploads/2023/07/Screenshot_20230718-105220.png |
| plexamp-artist-mix-builder.png | same | https://www.plex.tv/wp-content/uploads/2023/07/Screenshot_20230718-105647.png |
| plexamp-sonic-adventure.png | same | https://www.plex.tv/wp-content/uploads/2023/07/Sonic-Adventure-1.png |
| plexamp-equaliser.png | same | https://www.plex.tv/wp-content/uploads/2023/07/Screenshot_20230718-110230.png |
| plexamp-smart-playlist-filter.png | same | https://www.plex.tv/wp-content/uploads/2023/07/Smart-Playlist-Builder.png |
| plexamp-home-customisation.png | https://www.plex.tv/blog/plex-pro-week-24-my-plexamp-music-journey/ | https://www.plex.tv/wp-content/uploads/2024/09/plexamp_homescreen-800x1003.png |
| plexamp-autoplay-settings.png | same | https://www.plex.tv/wp-content/uploads/2024/09/plexamp-autoplay-800x290.png |
| plexamp-guest-dj.png | same | https://www.plex.tv/wp-content/uploads/2024/09/plexamp-guest-dj-groupie.png |
| plexamp-related-similar.png | https://www.plex.tv/plexamp/ | https://www.plex.tv/wp-content/uploads/2022/09/plexamp-supersonic_phones-1024x1209.png |
| plexamp-track-radio-up-next.png | https://support.plex.tv/articles/sonic-analysis-music/ | https://support.plex.tv/wp-content/uploads/sites/4/2021/08/track-radio.png |
| plex-web-sonic-analysis-setting.png | same | https://support.plex.tv/wp-content/uploads/sites/4/2021/08/sonic-analysis-under-edit-library.png |
| plex-htpc-lyrics.png | https://support.plex.tv/articles/215238778-automatic-lyrics-from-lyricfind/ | https://support.plex.tv/wp-content/uploads/sites/4/2015/12/Plex_HTPC-800x450.png |
| plex-bigscreen-home.png | https://support.plex.tv/articles/navigating-the-big-screen-apps/ | https://support.plex.tv/wp-content/uploads/sites/4/2018/11/Plex_HTPC-800x447.png |
| plex-bigscreen-library.png | same | https://support.plex.tv/wp-content/uploads/sites/4/2018/11/Plex_HTPC-5-800x451.png |
| finamp-home.png | https://github.com/jmshrv/finamp/tree/redesign/images/screenshots/android | https://raw.githubusercontent.com/jmshrv/finamp/redesign/images/screenshots/android/home_dark.png |
| finamp-player.png | same | https://raw.githubusercontent.com/jmshrv/finamp/redesign/images/screenshots/android/player_dark.png |
| finamp-queue.png | same | https://raw.githubusercontent.com/jmshrv/finamp/redesign/images/screenshots/android/queue_dark.png |
| finamp-lyrics.png | same | https://raw.githubusercontent.com/jmshrv/finamp/redesign/images/screenshots/android/lyrics_dark.png |
| jellyfin-androidtv-home.png | https://github.com/jellyfin/jellyfin-ux/tree/master/branding/android/tv/fastlane/tvScreenshots | https://raw.githubusercontent.com/jellyfin/jellyfin-ux/master/branding/android/tv/fastlane/tvScreenshots/1.png |

Notes on the images:

- `plex-htpc-lyrics.png` is the one 10-foot music screen Plex shows. The support page does not name the app in a caption. The file name says HTPC. App name is from the file name only.
- `plexamp-track-radio-up-next.png` shows the track menu entries Play, Play Next, Play Track Radio, and the BACK TO / UP NEXT / RELATED tabs.
- The Plex big-screen images show video libraries. They show the sidebar (with a Music entry) and the Recommended, Library, Categories tabs. No official Plex TV screenshot of a music library or now-playing screen was found.
- Jellyfin has no official music screenshot in the places read. The jellyfin.org site images (10.8) show video.
- Finamp images are from the redesign branch of the Finamp repository; the Finamp README calls the older images in the README "outdated".

## 8. Conflicts between sources

- Loudness Leveling, Sweet Fades, visualisers: the 2023 blog (P6) and plexamp.com (P7) list them in the free Plexamp. The older support pages (P5, P19, P3) call them Plex Pass features. Use the newer pages for Plexamp. For the Plex app, treat as Pass. Loudness analysis on the server needs a Pass either way (P23).
- Plexamp FAQ (P9) says Plexamp is a Labs app with no official support. That page is from 2017. Plexamp is now a flagship app (P6).
- The 2017 FAQ (P9) says Plexamp has no grid browse. The 2026 app has a full Library (P11, P16).

## 9. Not verified

1. Which Plexamp calls back Track Radio, Album Radio, Artist Radio, Mix Builders, Mixes for You, Guest DJ, Aural Fixations and Related tracks. No spec entry names them. Candidates are marked inferred.
2. The station kind numbers: which `stations/{n}` is Library, Time Travel, Random Album, Style, Mood, Decade. Only `1`, `2` and `7` appear in user logs.
3. Whether a PMS without Plex Pass still serves station and hub data for music. No source tests it.
4. The meaning of `musicAnalysis` on `GET /`. The values and the contents of `ownerFeatures` on a server without Pass.
5. The preference ids behind "Analyze audio tracks for sonic features" and the library "Sonic Analysis" switch.
6. A client call that says "this library is fully analysed". `includeOptionalElements=musicAnalysis` per track is the only lead.
7. How a client reads the listener's Plex Pass from plex.tv (`/api/v2/user` fields).
8. Whose Pass unlocks Plexamp premium features (listener or server owner), apart from the cases in section 6.2.
9. The numeric range for `PUT /:/rate` and how half stars and thumbs map to it.
10. Whether lyrics streams (`streamType` 4) are fetched through `/library/streams/{id}.{ext}`. Whether local lyrics need Pass.
11. Whether Plexamp uses `/downloadQueue` for downloads.
12. Any official description of the Plex app's TV now-playing screen, its queue and its keys. (Only an iOS document, P19, and an HTPC input list, P22, exist.)
13. Whether Plexamp's Home pins sync through a Plex service or the server.
14. Jellyfin web: visualiser, equaliser, sleep timer and crossfade. Not found by file name in the tree. The Tizen app's real behaviour on a 2018 TV.
15. Finamp: search behaviour, equaliser, visualiser.
16. Plex Home user restrictions in 2026. The statement in P12 is from 2023.

---

# Part B: Streaming music apps on TV


Research date: 2026-11-24. Scope: Spotify, Apple Music (tvOS), YouTube Music, Amazon Music (Fire TV), Tidal.
Target use: a TV music tab in SamSUCKS (remote only: arrows, enter, back, play/pause, ff/rw; no next/prev key).
Not repeated here: Plex API and Tizen limits (see `project/music/research.md`).

How to read: each fact ends with a source code like `[S1]`. The code maps to a URL in "Sources" at the end.
`(shot)` means the fact is read from an official screenshot, not from vendor text. Marketing renders are marked.

Fetch notes:
- Apple HIG pages are JavaScript pages. The text was read from Apple's own JSON endpoint (`developer.apple.com/tutorials/data/design/human-interface-guidelines/<page>.json`).
- Tidal support pages and `tidal.com/supported-devices` return HTTP 403 to automated fetches. The same support articles were read from Tidal's Zendesk article API (`support.tidal.com/api/v2/help_center/en-us/articles/<id>.json`). `tidal.com/supported-devices` was not read.
- `connect.spotify.com/tv` returned only a page title (no text). Spotify TV facts come from the newsroom, help pages and App Store screenshots.
- Amazon help page for lyrics returned 503 on the first fetch and was read on retry.

---

## 1. Spotify on TV

Platforms: smart TVs, game consoles, streaming devices [S1]. Lyrics launch list: PS4, PS5, Xbox One, Android TV incl. Fire TV, Samsung, Roku, LG, Sky, Comcast [S2].

| Topic | What the sources say |
|---|---|
| Navigation model | Top bar, centred: Home, Search, Your Library. Profile avatar at top right. A now-playing chip sits at top left on every screen (cover, title, artist, play/pause or equaliser icon) (shot) [S8]. Spotify says the profile is "always" at top right; select it to switch profile [S1]. |
| Home layout | Redesigned to match mobile/desktop: shortcuts to favourites, recently played, personalised picks "on top of the Home page" [S1]. Screenshot: a 2x4 grid of shortcut tiles (Liked Songs, Discover Weekly...), a large title area for the focused item, then "Recently played" shelf (shot) [S8]. |
| Playlist/album page | Left column: art, title, "Made for you", meta (type, year, track count, length), shuffle, add, big green Play button. Right column: vertical track list with art, title, artist. Focus ring is a white frame (shot) [S8]. |
| Now playing | Full-bleed video/art background. Bottom-left: cover, title, artist. Under it a thin progress bar with elapsed and total time. Round pause button at far left, in focus ring. Row below: previous, next, shuffle, repeat (music) or previous, next, back 15 s, forward 15 s (podcast). Right of row: Lyrics, "Queue & Jam", "Dark mode" pill buttons. "Save" button above the bar at right. Below: "About the artist/podcast" shelf (shot) [S8]. |
| Queue | Newsroom 2023: new Now Playing view lets you see and control what plays next. Before that, TV showed the next song only [S1]. Newsroom image: right-hand panel "Now playing" plus "Next in Queue" list beside the large art (shot, marketing render) [S1]. Queue entry on TV: select Play Queue icon, then "Queue & Jam" [S6]. |
| Library browse | "Your Library" tab exists [S8]. No text source describes TV library screens. |
| Search with remote | On-screen keyboard: one horizontal strip (globe, 123, SPACE, a to z, backspace). Header "What do you want to play?" with "Hold [mic] to dictate" (seen in the tvOS App Store set only; not confirmed for Samsung). "Recent searches" grid below (shot) [S8]. |
| Radio / mixes / autoplay | Home shows personalised mixes (Discover Weekly, Blend, Pop Mix, Radio, daylist) (shot) [S8]. No TV text source on autoplay. |
| Lyrics | Open Now Playing, move to the lyrics button at the right, select it. Lyrics show in the Now Playing view and "scroll in real time" [S2]. Screenshot: lyrics fill the screen, current line white and bold, other lines dim, small cover and title at bottom left (shot) [S8]. Help page: lyrics "may not be available on all devices"; no TV-specific text [S4]. |
| Visualiser / ambient / screensaver | "Dark mode": toggled from Now Playing; dims the screen and cuts visuals to "a minimal amount of information" [S1]. Screenshot of Dark mode: black screen, small title, controls grey (shot, marketing render) [S1]. No visualiser or screensaver text found. |
| Remote keys on now-playing | Not documented. Only fact: on TV, "press back from your remote" dismisses the Jam QR code notice [S6]. Screenshots show initial focus on the pause button (shot) [S8]. |
| Mini-player / persistent bar | Top-left chip on Home/Search/Library (shot) [S8]. |
| Phone as remote | Spotify Connect: tap device icon in the phone app, pick the TV [S5][S3]. Same Wi-Fi needed for first connect; after 10+ min paused you may need to reconnect [S5]. Login on TV by email/password, Connect, or PIN at spotify.com/pair [S3]. |
| Jam on TV | Premium host. Share QR code from the queue or from the notice at track end; guests scan with phone. Host settings in queue: let others change playback, volume, auto-invite [S6]. |
| Music video on TV | Premium. Start on phone, move to TV with Connect, tap "Switch to video" on the phone [S7]. |
| Profiles | "Who's listening?" screen with round avatars, Remove and Add account (shot, marketing render) [S1]. Samsung account link can sign you in on Samsung devices [S9]. |
| Settings | No text source on TV settings. |
| Vendor design rule | Spotify design docs have no TV section. One rule for embedded players: "no play controls other than play/pause" recommended; progress bar informational only [S10]. This is for apps that embed Spotify, not for Spotify's own TV app. |

---

## 2. Apple Music on Apple TV (tvOS)

| Topic | What the sources say |
|---|---|
| Navigation model | Left sidebar in the Music app: Search, Home, New, Sing (Apple TV 4K 3rd gen), Music Videos, Radio, Library, Now Playing [A9]. Library has its own sub-sidebar [A10]. |
| Home layout | Rows: Top Picks, Recently Played, Made for You, Stations for You, Replay. "More to Explore" at the bottom filters by category [A9]. Screenshot: large rounded tiles in a horizontal shelf, first tile enlarged by focus, back chevron + "Home" chip top left (shot) [A9]. "New" tab: featured playlists, trending, new releases, charts [A9]. |
| Now playing | Open from sidebar, or press and hold the TV button then use the Now Playing tab in Control Center [A7]. Screenshot: cover left, title below, lyrics right, progress bar and button row at bottom (Info, and icons at right) when controls are shown (shot) [A7]. |
| Controls | Show playback controls, then swipe up/down for button rows. Swipe down: Info, queue, lyrics. Swipe up: Favourite, More Options, Shuffle, Repeat, AutoPlay [A7]. |
| Queue | Show controls, swipe down, select Queue. Browse left/right, select a song to jump. Add from anywhere: press and hold the clickpad, choose Play Next or Play Last. No queue for stations, live radio, radio episodes [A7]. |
| Library browse | Sidebar > Library > Pins, Recently Added, Playlists, Artists, Albums, Songs, Music Videos, Made For You, Composers, genre rows. Filter and Sort buttons. Up to six Pins; press and hold to pin/unpin and to rearrange [A10]. |
| Search with remote | Sidebar > Search; field plus featured categories below. Natural-language search ("hit songs from movies"). Siri button for voice [A9]. The page gives no steps for keyboard or dictation entry. |
| Radio / mixes / autoplay | Radio: Apple Music Radio (Apple Music 1 and genre stations), local and international stations, episodes. Station schedule via press and hold. Create Station from a song, artist or Now Playing [A9]. AutoPlay: when on, queue adds up to ten similar songs after a playlist or mix ends [A7]. AutoMix / Crossfade transitions (off with Hi-Res Lossless) [A7][A11]. |
| Lyrics | With subscription, time-synced lyrics "word-by-word" [A8]. Show: controls, swipe down, Lyrics button; lyrics scroll in time [A7]. Screenshot: current phrase bright, words fade as sung, next lines dim, cover left (shot) [A7]. Jump to a line: hide controls with Back, move up/down through lyrics, press the clickpad centre to play from there; Back returns to the current line [A7]. Translation and pronunciation on matching languages [A7][A8]. If no Lyrics button: not available; More > View Full Lyrics may work [A8]. Setting "Larger Text" picks whether lyrics or pronunciation is larger [A11]. |
| Visualiser / ambient / screensaver | Screen saver "Music Albums" shows album art from your library [A12]. No Apple Music visualiser found. Music keeps playing when you leave the app; it stops if another app starts audio or video [A7]. |
| Remote keys on now-playing | Play/Pause button, or press clickpad centre, or press touch surface: play/pause. Press left on the clickpad ring: restart song. Press right: next song. Scrub: show controls, move left/right on the timeline [A7]. Back/Menu hides the controls or leaves lyrics jump mode [A7]. |
| Mini-player / persistent bar | Not documented. Playback continues outside the app; Control Center has a Now Playing tab [A7]. |
| Phone as remote | AirPlay/audio output chooser: press and hold TV button > Audio Controls [A7]. Apple Music Sing: iPhone becomes a microphone; QR code on TV; up to 30 more guests queue songs and send emoji; one mic at a time (tvOS 26) [A13]. |
| Sing | Sidebar "Sing". Needs subscription and Apple TV 4K (3rd gen), tvOS 26. In Now Playing: Lyrics button, swipe up, Apple Music Sing button; swipe up/down on the clickpad changes vocal volume only; Volume buttons change overall volume; Back/Menu closes the vocal slider [A13]. Screenshot shows a vertical vocal slider above the button row (shot) [A13]. |
| Settings | Settings > Apps > Music: Top Shelf content, Sing on Home Screen, Dolby Atmos, Audio Quality (High Quality AAC, Lossless, Hi-Res Lossless), Sound Check, Song Transitions, Larger Text, Use Listening History [A11]. |

---

## 3. YouTube Music on TV

Reached two ways: inside the YouTube TV app (side menu "Music"), or by the YouTube Music launcher icon on Android TV, which opens the Music tab of the YouTube app [Y2][Y4]. Google Play listing for the Android TV app calls it "the official YouTube Music experience for TVs" and says you can search by describing a song or lyrics [Y4].

| Topic | What the sources say |
|---|---|
| Navigation model | Left rail of icons that expands to a labelled panel: Search, Home, Music, Movies & shows, News, Gaming, Subscriptions, Library; Settings at the bottom; avatar on top (shot) [Y4]. Press left to open the side menu, pick "Music" [Y2]. YouTube app help: left-side navigation, secondary bar with tabs such as Recommended, Charts, Music [Y3]. |
| Home layout | Inside Music tab: rows titled "Recommended", "Mixed for you", "Listen again". Square tiles with title, "YouTube Music", "Playlist - 100+ songs". Focused tile has a white frame (shot) [Y4]. Mix tiles: Your Likes, Discover Mix, Your Mix, New Release Mix (shot) [Y4]. Android TV home also gets a YouTube Music row of song suggestions (2020) [Y1]. |
| Now playing | Full-screen video or visualiser. Bottom overlay: artist, view count, title; progress bar with scrubber and time; row with more (three dots), channel avatar, captions, previous, pause (labelled "Pause"), and "NEXT" with the next track's title, artist and art at right. A shelf of cover tiles below (shot) [Y4]. 2020 blog: playback screen shows song and artist name and a progress bar [Y1]. |
| Queue | On TV, the "TV queue" is managed from a phone/tablet/computer while casting [Y3]. While casting, items not normally in YouTube Music may appear in the player and queue [Y2]. The "NEXT" preview and the shelf under the video (shot) [Y4]. No text source describes a TV-side queue editor. |
| Library browse | "Library" in the left panel; 2020 blog: saved playlists and liked songs, plus uploads on Android TV OS [Y1][Y4]. |
| Search with remote | "Search" at top of the left rail [Y4][Y3]. Voice: microphone on the remote if present [Y3]. Play listing: search by describing a song or its lyrics [Y4]. |
| Radio / mixes / autoplay | Mixes row (Discover, Your, New Release) (shot) [Y4]. No text source on autoplay or radio on TV. |
| Screenshot age | The Play listing screenshots look old: the playback shot reads "Premiered Feb 20, 2020" and the only text source on the layout is the 2020 blog. Treat the layout as the 2020-era Android TV app; it may differ now (shot) [Y4][Y1]. |
| Lyrics | Not found for TV in YouTube Music help. A help-centre thread only covers phones. Not verified. |
| Visualiser / ambient / screensaver | Official visualiser videos play as video ("[Official Visualizer]" in screenshot) (shot) [Y4]. Android TV rule: audio-only apps should not block Ambient Mode unless they show non-static imagery such as music videos [G3]. |
| Remote keys on now-playing | YouTube app help: press up or down on the remote to reveal video details during playback [Y3]. Nothing else documented for music. |
| Mini-player / persistent bar | 2020 blog: planned background play after leaving the app for Premium, "similar to mobile" [Y1]. Not confirmed as shipped. Android TV shows a system "Now Playing" card on the home screen for any app with an active media session [G4]. |
| Phone as remote | Cast icon in the phone app; the phone app becomes a remote for YouTube on TV. Same Wi-Fi [Y2]. |
| Settings | Settings icon at the bottom of the rail (shot) [Y4]. No text source on contents. |

---

## 4. Amazon Music on Fire TV

Two states exist. The older Fire TV app is documented in a 2024 Amazon article. A new Fire TV app was announced on 2026-09-30 for "later this fall" [M1].

| Topic | What the sources say |
|---|---|
| Navigation model (older app) | Search box at top; tabs on the left for home, your music (incl. custom playlists), recently played [M3]. |
| Navigation model (new app) | Amazon says "dedicated hubs" for music, podcasts, performances; "built for the living room" [M1]. Marketing render: small left icon rail (search, home, library), top filter chips All / Music / Podcasts / Performances (shot, marketing render) [M1]. |
| Home layout (new app) | Large hero banner tiles ("Pop Culture"), then shelves such as "Video Playlists for you" (shot, marketing render) [M1]. Video and album art "preview automatically as customers browse" [M1]. |
| Now playing | Older app: when you select music "the screen fills with visualizations like album covers, lyrics, and trivia information" [M3]. New app: toggle between audio and video; related playlists; lyrics [M1]. Podcast render shows a "Switch to audio" button and a transport row with previous, back-skip, play, forward-skip (shot, marketing render) [M1]. Live concert render: LIVE badge, title, progress bar, a captions button at the right (shot, marketing render) [M1]. |
| Queue | Not documented in the sources read. |
| Library browse | Older app: "your music" tab with custom playlists [M3]. |
| Search with remote | Search box at top [M3]. Alexa voice remote: the microphone button opens system voice search and apps cannot intercept it [M7]. New app: ask Alexa+ for music "by mood, activity, or artist" [M1]. |
| Radio / mixes / autoplay | Listing: free tier has "thousands of stations and top playlists"; Prime has shuffle play; Unlimited has any song on demand [M5]. No autoplay text. |
| Lyrics | Amazon help: lyrics are available on Web, Android, iOS and "Amazon Devices" for supported songs and "scroll in sync with the music" [M4]. New Fire TV app lets customers "see song lyrics" [M1]. No Fire TV button path in the sources read. |
| Visualiser / ambient / screensaver | Fire TV Ambient Experience: when audio plays there, a "Now Playing" indicator shows album art, state, artist, song. Control with remote buttons or voice. Select/OK on the indicator returns to full-screen audio. Short-press the power button or say "Go to Ambient" to move playback to Ambient [M2]. Ambient is not on all Fire TV devices [M2]. |
| Remote keys on now-playing | App-specific mapping not documented. Platform: Play/Pause is a toggle; Rewind and Fast Forward "rewind or skip backwards" / "fast forward or skip ahead in media playback contexts"; Back returns to the previous screen [M7]. The page does not say what Rewind/Fast Forward do for music [M7]. |
| Mini-player / persistent bar | Ambient "Now Playing" indicator (above) [M2]. |
| Phone as remote | Cast audio from a phone into Ambient; app must be installed and signed in on the Fire TV [M2]. |
| Settings | Not found. |

---

## 5. Tidal on TV

| Topic | What the sources say |
|---|---|
| Platforms | Apple TV (tvOS 15+ per support; App Store listing says tvOS 17+), Android TV [T1][T2][T8]. Link by code at link.tidal.com [T1][T2]. |
| Navigation model | Apple TV: top pill bar with four tabs: Home, My Collection, Search, Now Playing; focused tab is a white pill (shot) [T8]. |
| Home layout | Hero area with artist/album art, title, short blurb, then "Featured" shelf of tiles; focused tile is full-colour, others dim (shot) [T8]. |
| Now playing | Centred square cover, title with "E" badge, artist; blurred cover colours as background; no on-screen buttons shown (shot) [T8]. |
| Playlist page | Title, "by TIDAL", item count and length, blurb with MORE, buttons Play, Shuffle, Favourite; track list with VIDEO badges and durations; card at right (shot) [T8]. |
| Video playback | Full-screen music video with a thin progress bar, elapsed and remaining time (shot) [T8]. |
| Queue | Help page describes Play Queue for desktop and mobile only ("Now Playing, Next Up, recently played"). If the queue is empty Tidal builds a "Next Up" queue from the last selection [T4]. Nothing for TV. |
| Library browse | "My Collection" tab (shot) [T8]. My Mix lives on the My Collection page, up to eight mixes [T5]. |
| Search with remote | "Search" tab (shot) [T8]. No text on keyboard or voice. |
| Radio / mixes / autoplay | Apple TV: Artist Radio is not available [T1]. My Mix and Daily Discovery (10 new tracks a day) exist [T5][T6]; whether shown on TV is not stated. |
| Lyrics | "Can I see the lyrics on my TV app? Not at this time." Lyrics on mobile, desktop and web only. Lines are time-synced and the current line is highlighted (not per word) [T3]. |
| Visualiser / ambient / screensaver | Not documented. Now Playing is album art over a blurred colour field (shot) [T8]. |
| Remote keys on now-playing | Not documented. |
| Mini-player / persistent bar | Not documented. Now Playing is a tab (shot) [T8]. |
| Phone as remote | Tidal Connect and AirPlay exist as separate help articles; not read in detail. |
| Settings | Apple TV app has no Settings page; manage settings in the mobile or web app [T1]. Apple TV app cannot favourite single tracks (albums, playlists, artists only) [T1]. |
| Audio | Dolby Atmos on Apple TV 4K (tvOS 13+) and Nvidia Shield; Atmos over Apple TV needs HDMI eARC [T7]. |

---

## 6. Cross-app comparison

Y = documented. (shot) = seen in an official screenshot only. - = not found in primary sources.

| Feature | Spotify | Apple Music | YouTube Music | Amazon Music | Tidal |
|---|---|---|---|---|---|
| Nav model | Top bar (Home, Search, Library) | Left sidebar | Left rail, expands to labels | Left tabs / icon rail + top chips | Top pill tabs |
| Persistent mini-player | Top-left chip (shot) | - (Control Center tab) | - (Android TV system card) | Ambient "Now Playing" indicator | Now Playing is a tab |
| Home = rows of tiles | Y | Y | Y | Y | Y |
| Now-playing: cover + title + progress | Y | Y | Y | Y (video) | cover + title only (shot) |
| Queue on TV | Y (Queue & Jam, side panel) | Y (swipe down > Queue) | phone-managed TV queue | - | - (not on TV page) |
| Lyrics on TV | Y, synced | Y, word-synced | - | Y (new app, per Amazon) | No (stated) |
| Search: on-screen keyboard | Y (horizontal strip, shot) | Field (steps not given) | - | - | - |
| Search: voice | Hold mic to dictate (tvOS shot only) | Siri | Remote mic | Alexa remote mic, Alexa+ | - |
| Autoplay / radio | - | Y (AutoPlay, Radio, Stations) | Mixes (shot) | Stations (listing) | No Artist Radio on Apple TV |
| Visualiser / ambient | Dark mode | Screen saver "Music Albums" | Visualiser videos | Ambient Experience indicator; older app visuals | - |
| Phone as remote | Spotify Connect, Jam QR | AirPlay, iPhone mic (Sing) | Cast | Cast to Ambient | Tidal Connect (not read) |
| Documented now-playing keys | - | Y (Play/Pause, left, right, swipe) | up/down shows details | platform keys only | - |
| TV settings screen | - | Y (Settings > Apps > Music) | gear icon (shot) | - | None on Apple TV |

---

## 7. TV design rules published by the platforms

### Apple tvOS (Human Interface Guidelines)
| Rule | Source |
|---|---|
| Viewers sit "often 8 feet or more" from the TV. Input: Siri Remote, game controller, phone apps. | [A1] |
| Safe area: inset primary content 60 pt top and bottom, 80 pt left and right. | [A3] |
| Leave padding between focusable items: a focused item grows and must not cover other content. | [A3] |
| Embrace focus: items highlight and expand as focus moves. Rely on system focus effects. Reach every element with directional input. | [A1][A4] |
| Do not move focus without user input, except when the focused item disappears. | [A4] |
| Selecting a focused item is a separate press from moving focus. | [A4] |
| In full-screen content, gestures act on the content, not on focus. | [A4] |
| Back: open the parent of the current screen, not the previous screen. At app top level: Home Screen. Press and hold Back goes Home. | [A2] |
| Play/Pause: play, pause or resume. | [A2] |
| Touch surface swipe: change focus. Press: activate or go deeper. | [A2] |
| Do not act on inadvertent taps during live playback. | [A2] |
| Tab bar (tvOS): 68 pt high, top edge 46 pt from the top; pressing Menu always returns focus to the tab bar. | [A5] |
| Type styles (pt): Title 1 76, Title 2 57, Title 3 48, Headline 38, Subtitle 38, Callout 31, Body 29, Caption 1 25, Caption 2 23. System font SF Pro. | [A6] |

### Android TV / Google TV (Android developer docs)
| Rule | Source |
|---|---|
| Average viewing distance 3 m (10 ft). Keep text large, limit reading. | [G1] |
| Navigate by D-pad (up, down, left, right, select); give instant, distinct feedback. | [G1] |
| TV is shared: protect personal info. | [G1] |
| Design at 960x540 dp, assets for 1080p. Overscan margin 5%: 48 dp sides, 27 dp top/bottom (page also rounds to 24 dp and quotes 58/28 dp). "Most modern TVs no longer have overscan issues." | [G2] |
| 12-column grid, 52 dp columns, 20 dp gutters. | [G2] |
| Layout templates: Browse (rows), Left overlay, Right overlay, Center overlay, Bottom overlay, Content details, Compilation, Grid. | [G2] |
| Do not use too many panels; keep focus paths following reading order. | [G2] |
| Typography: Roboto default; larger type on TV; avoid decorative fonts. | [G5] |
| Quality: D-pad centre pauses and resumes; D-pad left/right fast-forward and rewind the current track; play/pause key toggles. | [G3] |
| Quality: Back leads to the TV home screen; app must not need a Menu key. | [G3] |
| Quality: audio that continues after leaving needs a system Now Playing card; selecting it must reach a screen where playback can pause. | [G3][G4] |
| Quality: audio-only playback must not block Ambient Mode, unless it shows non-static imagery. | [G3] |

### Amazon Fire TV
| Rule | Source |
|---|---|
| Keep UI out of the outer 5% of each edge; focused item and text inside the inner 90%. | [M6] |
| Design for 1080p (1920x1080, 960x540 dp). | [M6] |
| Body text at least 14 sp (about 28 px at 1080p). | [M6] |
| Every actionable element reachable with the D-pad. Left/Right in 1D lists wrap; on home, Left returns to the nav menu. | [M6] |
| Show focus clearly; briefly show a selected state on Select. | [M6] |
| Low information density; less saturated colours; cool colours better than warm. | [M6] |
| Remote keys: Back, Menu, Select, D-pad, Play/Pause (toggle), Rewind, Fast Forward. Home and Mic are system keys. | [M7] |
| Play/Pause, Rewind, Fast Forward may be missing on some remotes: also handle D-pad. | [M7] (search-result summary only; not in the fetched table) |

### Samsung
Not researched here (`project/music/research.md` covers Samsung screen saver control (`webapis.appcommon.setScreenSaver`) and Tizen media-key registration (`tizen.tvinputdevice`) for music. It has no Samsung remote or layout design rules, and none were researched here).

---

## 8. Patterns seen across apps (for SamSUCKS)

Observations, not requirements:
1. All five apps use one persistent top or left nav. Spotify also keeps a mini now-playing chip on every screen (shot) [S8]; Tidal and Apple make Now Playing a destination in the nav [T8][A9].
2. Both Spotify and Apple put queue and lyrics behind separate buttons on Now Playing, not on the main view [S8][A7].
3. Lyrics on TV: current line bright, rest dim, scroll with time [S2][A7]. Tidal has no TV lyrics [T3].
4. Android TV and Fire TV map D-pad centre/Play-Pause to pause, and left/right or Rewind/Fast Forward to skip/seek [G3][M7]. Apple maps left/right clickpad presses to restart/next [A7]. The platforms do not define ff/rw as next/previous track; Android TV says seek within the track [G3]. Using ff/rw for next/previous track is a SamSUCKS choice with no vendor precedent; Apple's left/right clickpad presses (restart/next) are the closest model [A7].
5. Search: Spotify uses a horizontal one-row keyboard with a dictate hint (shot) [S8].
6. Dim "ambient" playback modes exist (Spotify Dark mode [S1], Apple Music Albums screen saver [A12], Fire TV Ambient [M2]). All stay low-motion.

---

## 9. Image list

Folder: `/Users/chriswharton/code/samsucks/project/music/img/`. All fetched with `curl`, checked with `file` (PNG/JPEG data), not executed. All under 1.5 MB (largest about 1.35 MB).
Other files in that folder (finamp-*, plexamp-*, jellyfin-*, plex-*) belong to other research parts and are not listed.

| File | Source page | Image URL |
|---|---|---|
| spotify-home.jpg | https://apps.apple.com/us/app/spotify-music-and-podcasts/id324684580?platform=tv | https://is1-ssl.mzstatic.com/image/thumb/PurpleSource211/v4/76/8e/cb/768ecb7c-60d2-be6a-5294-b301f4357918/screenshot_spotify_tv_01.png/1920x1080bb.jpg |
| spotify-lyrics.png | same | https://is1-ssl.mzstatic.com/image/thumb/PurpleSource211/v4/24/94/1d/24941d23-2c39-2c4e-9eac-a53cb835aa08/screenshot_spotify_tv_02.png/1920x1080bb.png |
| spotify-playlist.png | same | https://is1-ssl.mzstatic.com/image/thumb/PurpleSource221/v4/f7/79/5f/f7795fbb-cf32-1a4e-be64-7da245532c41/screenshot_spotify_tv_03.png/1920x1080bb.png |
| spotify-now-playing-podcast.jpg | same | https://is1-ssl.mzstatic.com/image/thumb/PurpleSource221/v4/98/5e/17/985e1756-6d6e-35a9-1d40-0fc186b6d803/screenshot_spotify_tv_04.png/1920x1080bb.jpg |
| spotify-now-playing.jpg | same | https://is1-ssl.mzstatic.com/image/thumb/PurpleSource211/v4/02/28/de/0228dea9-afe8-b508-34a6-9e8992db8378/screenshot_spotify_tv_05.png/1920x1080bb.jpg |
| spotify-search.png | same | https://is1-ssl.mzstatic.com/image/thumb/PurpleSource211/v4/2c/83/90/2c839040-a606-c691-74d4-6a515e47e55c/screenshot_spotify_tv_06.png/1920x1080bb.png |
| spotify-queue.png | https://newsroom.spotify.com/2023-11-09/find-your-favorite-audio-more-easily-with-the-redesigned-spotify-on-tv-experience/ | https://storage.googleapis.com/pr-newsroom-wp/1/2023/11/Playback-queue-1024x542.png |
| spotify-dark-mode.png | same | https://storage.googleapis.com/pr-newsroom-wp/1/2023/11/Dark-Mode-1024x542.png |
| spotify-profile-switch.png | same | https://storage.googleapis.com/pr-newsroom-wp/1/2023/11/Account-Switching-1024x542.png |
| tidal-home.jpg | https://apps.apple.com/us/app/tidal-music-hifi-sound/id913943275?platform=tv | https://is1-ssl.mzstatic.com/image/thumb/PurpleSource221/v4/ea/9e/7c/ea9e7ca7-3be9-2e03-dace-9bd225536f91/8d2678e0-4a04-4ef3-9cfd-5e894c92b74e_01-Apple-TV-Featured.jpg/1920x1080bb.jpg |
| tidal-now-playing.jpg | same | https://is1-ssl.mzstatic.com/image/thumb/PurpleSource221/v4/f8/a0/b2/f8a0b256-251d-61ef-20dd-9e72c9b9e08b/Simulator_Screenshot_-_Apple_TV_4K__U00283rd_generation_U0029_-_2026-08-28_at_14.36.16.png/1920x1080bb.jpg |
| tidal-video-playback.jpg | same | https://is1-ssl.mzstatic.com/image/thumb/PurpleSource221/v4/81/dc/b4/81dcb4ee-0cea-6371-630e-47d4be9677d2/9b091681-2671-4f62-b41c-f9456a193bbc_03-Apple-TV-Video.jpg/1920x1080bb.jpg |
| tidal-playlist.jpg | same | https://is1-ssl.mzstatic.com/image/thumb/PurpleSource221/v4/de/18/ec/de18ec8c-fb72-e60e-e4db-b4b2bad56cdb/222.png/1920x1080bb.jpg |
| youtube-music-recommended.png | https://play.google.com/store/apps/details?id=com.google.android.youtube.tvmusic&hl=en_US | https://play-lh.googleusercontent.com/fqLvdjgXIGM2E-PdkI7SR9iklH112wyTJuo43Xg0T98D6KtfUsqyQWhxU385I_x588yDYJ4Vg1BqM861baEe=w1920-h1080 |
| youtube-music-mixes.png | same | https://play-lh.googleusercontent.com/doqxm9hxu7gtvc88b-zNTgb0CxAk09zmIqvxSmqw-YlhuI1fIMWgsJ66KFcN_Z0PmsK1Cj8xdCutmkE6V6SbNA=w1920-h1080 |
| youtube-music-sidebar.png | same | https://play-lh.googleusercontent.com/bp08LDFSPyXUSyL_LXR1MHXNnnYGFkSKLqJNEpw3ByK4z9B-I86rCDO1ln6_-otuwp0C7-qSPRy_EOEUjixWAQ=w1920-h1080 |
| youtube-music-playback.jpg | same | https://play-lh.googleusercontent.com/2JLzUItu2yT7RaykSp9LKEmY0EzaLwE9Lmn2zEkX_iaO3mBdDsKQXCnuAVl-vDCUT6K5FSoOEarTXPLmib4I2Gc=w1920-h1080-rj |
| apple-music-lyrics.png | https://support.apple.com/guide/tv/now-playing-atvbef12564e/tvos | https://ipcdn-web.apple.com/assets/v2/web/03ca76e6-109c-4e44-81bc-9de32f910c38 |
| apple-music-sing.png | https://support.apple.com/guide/tv/sing-atvbd965bc0d/tvos | https://ipcdn-web.apple.com/assets/v2/web/a60ef22a-f098-4f1d-bd86-39042685ea7d |
| apple-music-home.png | https://support.apple.com/guide/tv/music-app-at-a-glance-atvb9380f7dd/tvos | https://ipcdn-web.apple.com/assets/v2/web/5e9bc4a6-b98b-459b-a947-f853ff703311 |
| amazon-music-home.png | https://www.aboutamazon.com/news/devices/alexa-plus-fire-tv-hub-mobile-app-updates | https://assets.aboutamazon.com/dims4/default/4110315/2147483647/strip/true/crop/1600x900+0+0/resize/1320x743!/quality/90/?url=https%3A%2F%2Fassets.aboutamazon.com%2Fd1%2F5d%2F424c172f404f9c5b2b5edd681a2a%2Famazon-music-app-on-fire-tv-screensinline-amazonnews-ck92926.png |
| amazon-music-live-concert.png | same | https://assets.aboutamazon.com/dims4/default/8925cab/2147483647/strip/true/crop/1600x900+0+0/resize/1320x743!/quality/90/?url=https%3A%2F%2Fassets.aboutamazon.com%2F7d%2Fcc%2F059e1f5c420f94a70d685493d72e%2Famazon-music-app-on-fire-tv-noah-kahan-on-amazon-music-live-inline-amazonnews-ck92926.png |

Notes on images:
- 22 images total. Apple App Store/Play listing screenshots were re-encoded by the vendor image CDN at the size in the URL. The Spotify and Tidal source files are PNG; where the PNG was over 1.5 MB or the vendor delivers JPEG, the `.jpg` form was taken (URL ends `.jpg`).
- `amazon-music-*.png` and `spotify-queue/dark-mode/profile-switch.png` are marketing renders (a TV frame drawn around a UI), not raw screen captures. `spotify-home.jpg` has a marketing frame and headline around the UI.
- No Apple Music tvOS screenshots exist on the App Store (system app). The three Apple images come from Apple Support guide pages and are small (about 1144x644).
- The four `youtube-music-*` images are from the Google Play listing for the Android TV app and look 2020-era (playback shot: "Premiered Feb 20, 2020"); they may not match the current app.
- Tidal Android TV, Fire TV (older Amazon Music app) and Samsung screenshots were not found on official pages.

---

## 10. Not verified

- Spotify: remote key mapping on Now Playing (play/pause, ff/rw, up/down, Back); TV library layout; settings screen; autoplay on TV; visualiser. `connect.spotify.com/tv` gave no text.
- Spotify Samsung/Tizen app: no Samsung-specific UI source found; the screenshots are the App Store tvOS set, and layout may differ on Tizen. Samsung-specific help only covers account linking [S9].
- Spotify design docs (developer.spotify.com) have no TV guidance [S10].
- Apple Music: search keyboard and dictation steps (page gives none); a mini-player; visualiser. The "Show During Music and Podcasts" screen saver switch came from a search-result summary of Apple's screen saver settings page, not from a fetched page (URL: https://support.apple.com/guide/tv/adjust-screen-saver-settings-atvbfa999b99/tvos). The Apple newsroom tvOS 26 page was read only through a search summary; the Sing facts used here come from the support page [A13].
- YouTube Music: lyrics on TV; queue editing on TV; Now Playing remote keys beyond up/down; settings contents; whether background play after leaving the app shipped (2020 blog said "planned"). The YouTube Music TV app is partly a launcher into the YouTube app, so its behaviour may follow YouTube TV rules. A 2025 report of lyrics for music videos on TV came only from a secondary video summary and was not used.
- Amazon Music: new Fire TV app details beyond Amazon's 2026-09-30 post (not yet released at that date; no Now Playing text); queue; settings; Fire TV button path for lyrics; real remote-key behaviour inside the app. The older app's description is from a Feb 2024 article and may be out of date. The Amazon remote-input page was fetched; its table gives no music-specific behaviour for Rewind/Fast Forward. The "may be missing on some remotes" line in section 7 is from a search summary only.
- Tidal: any TV queue UI, search UI, keys, Now Playing controls; `tidal.com/supported-devices` (403); Tidal Connect and AirPlay articles not read; Samsung/LG/Fire TV Tidal apps not covered (only Apple TV and Android TV articles read). The App Store listing says tvOS 17+, the support page says tvOS 15+.
- Tidal Zendesk article dates: Apple TV 2026-03-12, Android TV 2026-01-09, lyrics 2026-03-12 (from the API `updated_at`).
- Screenshots show state at the time Spotify, Tidal, Google and Apple published them; the Spotify tvOS set shows Lyrics, Queue & Jam and Dark mode, which matches the 2023 newsroom text, so it is at least that recent.
- Text-size numbers for Spotify, YouTube Music, Amazon Music and Tidal apps: not published. Only platform rules (section 7) exist.
- Samsung Tizen TV design/remote rules: out of scope.

---

## Sources

Apple
- [A1] https://developer.apple.com/design/human-interface-guidelines/designing-for-tvos
- [A2] https://developer.apple.com/design/human-interface-guidelines/remotes
- [A3] https://developer.apple.com/design/human-interface-guidelines/layout
- [A4] https://developer.apple.com/design/human-interface-guidelines/focus-and-selection
- [A5] https://developer.apple.com/design/human-interface-guidelines/tab-bars
- [A6] https://developer.apple.com/design/human-interface-guidelines/typography
- [A7] https://support.apple.com/guide/tv/now-playing-atvbef12564e/tvos (Control music playback on Apple TV 4K)
- [A8] https://support.apple.com/en-us/105015 (See lyrics in Apple Music on your Apple TV)
- [A9] https://support.apple.com/guide/tv/find-music-to-listen-to-or-watch-atvb2840efb2/tvos
- [A10] https://support.apple.com/guide/tv/library-atvb9ed3ea39/tvos
- [A11] https://support.apple.com/guide/tv/adjust-music-app-settings-atvba3404860/tvos
- [A12] https://support.apple.com/guide/tv/set-up-screen-savers-atvbfa799b87/tvos
- [A13] https://support.apple.com/guide/tv/sing-atvbd965bc0d/tvos

Spotify
- [S1] https://newsroom.spotify.com/2023-11-09/find-your-favorite-audio-more-easily-with-the-redesigned-spotify-on-tv-experience/
- [S2] https://newsroom.spotify.com/2021-11-18/you-can-now-find-the-lyrics-to-your-favorite-songs-in-spotify-heres-how/
- [S3] https://support.spotify.com/us/article/spotify-on-tv/
- [S4] https://support.spotify.com/us/article/lyrics/
- [S5] https://support.spotify.com/us/article/spotify-connect/
- [S6] https://support.spotify.com/us/article/jam/
- [S7] https://support.spotify.com/us/article/music-videos/
- [S8] https://apps.apple.com/us/app/spotify-music-and-podcasts/id324684580?platform=tv
- [S9] https://support.spotify.com/us/article/samsung-and-spotify/
- [S10] https://developer.spotify.com/documentation/design

YouTube Music / Google
- [Y1] https://blog.youtube/news-and-events/expanding-youtube-music-experience-tvs/ (dated Oct 12, 2020)
- [Y2] https://support.google.com/youtubemusic/answer/9231765?hl=en&co=GENIE.Platform%3DAndroid
- [Y3] https://support.google.com/youtube/answer/7583931?hl=en
- [Y4] https://play.google.com/store/apps/details?id=com.google.android.youtube.tvmusic&hl=en_US
- [G1] https://developer.android.com/design/ui/tv/guides/foundations/design-for-tv
- [G2] https://developer.android.com/design/ui/tv/guides/styles/layouts
- [G3] https://developer.android.com/docs/quality-guidelines/tv-app-quality
- [G4] https://developer.android.com/training/tv/playback/now-playing
- [G5] https://developer.android.com/design/ui/tv/guides/styles/typography

Amazon
- [M1] https://www.aboutamazon.com/news/devices/alexa-plus-fire-tv-hub-mobile-app-updates (Sep 30, 2026)
- [M2] https://www.amazon.com/gp/help/customer/display.html?nodeId=GBPWEYJM55AGHFJM
- [M3] https://www.aboutamazon.com/news/entertainment/how-to-listen-to-amazon-music (Feb 13, 2024)
- [M4] https://www.amazon.com/gp/help/customer/display.html?nodeId=T7Vr52cJWK0sj67dLP
- [M5] https://www.amazon.com/Amazon-com-Amazon-Music/dp/B071ZTJWM7
- [M6] https://developer.amazon.com/docs/fire-tv/design-and-user-experience-guidelines.html
- [M7] https://developer.amazon.com/docs/fire-tv/remote-input

Tidal
- [T1] https://support.tidal.com/hc/en-us/articles/360001268058-Apple-TV
- [T2] https://support.tidal.com/hc/en-us/articles/360001264517-Android-TV
- [T3] https://support.tidal.com/hc/en-us/articles/4404289436433-View-lyrics
- [T4] https://support.tidal.com/hc/en-us/articles/360004182777-Play-Queue
- [T5] https://support.tidal.com/hc/en-us/articles/360000702697-My-Mix
- [T6] https://support.tidal.com/hc/en-us/articles/23351150845329-Daily-Discovery
- [T7] https://support.tidal.com/hc/en-us/articles/360004255778-Dolby-Atmos
- [T8] https://apps.apple.com/us/app/tidal-music-hifi-sound/id913943275?platform=tv
