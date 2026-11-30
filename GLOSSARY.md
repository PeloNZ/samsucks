# SamSUCKS

A Plex client for Samsung Tizen TVs.

## Builds and releases

**Release build**:
The app as it ships to users. It runs on the TV alone and contains no dev tooling.
_Avoid_: prod build

**Dev build**:
The app with the perf overlay, log forwarding and remote control, for the developer's TV only.
_Avoid_: debug build

**Author certificate**:
The key that signs every package of the app. All versions must carry the same one, or a TV refuses the upgrade.
_Avoid_: signing key, cert

**Signing profile**:
A named pair of the author certificate and Samsung's public distributor certificate, which the Tizen CLI uses to sign a package.
_Avoid_: security profile

## Items

**Item**:
A Plex metadata record that the app shows: movie, show, season, episode, and later track, album or photo.
_Avoid_: media, entry

**Tile kind**:
A named tile size (width, height, optional grid columns) in the registry. The core kinds are fixed: `poster`, `wide`, `grid`, `episode`. A feature may add kinds; it cannot redeclare a core kind, and two features cannot declare the same kind.
_Avoid_: tile type, tile size

**Feature module**:
An ES module bundled at build time that describes what one kind of media adds: item types and their presentation. Movies & TV is the first. The app has no runtime plugins.
_Avoid_: plugin, extension

**Feature registry**:
The pure lookup built from the ordered list of feature modules in `app/js/features/index.js`. Code asks the registry about an item type and never imports a feature module. It throws when two features declare the same item type, section type, hub type or tile kind.

**Presentation**:
What a view shows for an item and a kind: art, title, subtitle, meta line, badge, progress and logo.
_Avoid_: view model

## Sign-in

**Connection**:
The Account, the active Home user and the Plex Media Server the app talks to. Only the Account token persists; a restart shows the user screen.
_Avoid_: session (the code name for its stored state)

**Account**:
The full Plex Home member who signed this TV in with a Sign-in code. Its token lists the Home users and switches between them; no other request uses it.
_Avoid_: owner, admin

**Home user**:
A user in the Account's Plex Home, managed or full, that the app acts as. The user screen lists them; "profile" is fine in the UI, not in code.
_Avoid_: profile (in code), member

**User PIN**:
The PIN of a Home user, asked on every switch to a protected user.
_Avoid_: PIN (bare: the Plex API name for the Sign-in code)

**Sign-in code**:
The short code the user enters at plex.tv/link, or scans as a QR code, to sign this TV in. It expires and is replaced.
_Avoid_: PIN (the Plex API name)

**Server pick**:
The step where an account with several servers chooses one.
_Avoid_: server selection

## Playback

**Playback session**:
One play of one item, from opening the media to the last timeline report. It chooses the play mode, reports progress to Plex and stops cleanly.
_Avoid_: player (the screen and the backend are separate things)

**Direct play**:
The TV decodes the original file from the server. No conversion.
_Avoid_: native play

**HLS fallback**:
Plex converts the audio or container and the TV plays the result as an HLS stream. Used when the TV cannot decode the file, or when direct play fails once.
_Avoid_: transcode (Plex may copy the video and convert only the audio)

**Capabilities**:
The codecs and containers a TV decodes directly, chosen by its Tizen platform version.
_Avoid_: DIRECT table, profile

## Lists

**Tile pool**:
The fixed set of tiles that a row or grid reuses as the user scrolls. Each pool slot shows one item at a time.
_Avoid_: tile cache, virtual list

**Library**:
One list of a Plex library section that the user browses as a grid: a Movies or TV section, or one item type of a Music section (Albums, Artists). It holds a Library view, the loaded pages, the letter index and, while the filter panel is open, a draft of the filters (`createLibrary`, `app/js/library.js`).
_Avoid_: section (the Plex API name), library screen (the UI)

**Library view**:
The sort and filter state of one library: sort field, direction and filter values. It is saved per user, server and library; the Albums and Artists tabs of one Music section each have their own.
_Avoid_: library state, library settings

## Music

**Music tab**:
The screen that opens from a Music library in the Home top bar. Its tabs are Discover (a Stations row, then the section's hubs), Albums, Artists and Playlists. Albums and Artists are libraries with their own sorts, filters and saved views. Back returns to the main Home.
_Avoid_: Music screen (the code name), music library page

**Music section**:
A Plex library of section type `artist`. Audiobook libraries have the same type and show as music. The main Home shows no music rows.
_Avoid_: artist library

**Album strip**:
The row of the artist's album covers at the top of the album page, oldest first, with every copy of a duplicate album. Left and Right on it replace the album shown in place: same screen, new tracks. With fast presses the last album wins. Up from Play and Shuffle reaches it; Up from it leaves the screen to the chip.
_Avoid_: album carousel, discography row

**Album page**:
The screen that opens from an album tile, in layout L3. It shows the cover, title, "Artist · year", Play, Shuffle and a pooled track list on the left, and a right column with About this album (review, facts, style and mood chips) and Similar albums. Each part loads on its own, shows a loader after 100 ms and fades in. Focus opens on track 1; Up from track 1 reaches Play and Shuffle, and Up from those reaches the album strip. Track numbers are the server's `index` values, gaps included. The playing track's row has a marker. The playlist page shares the track list but keeps its own layout, with focus on Play.
_Avoid_: album detail

**Artist page**:
The screen that opens from an artist tile. A hero shows the photo, name, genre and country, Play, Shuffle and, when the server has a station for the artist, Radio. A tab row sits under it, with the tabs Popular, one per album type that holds albums (a pooled grid), Similar and About; each tab shows only when its data has content. Focus opens on Play; its zones are the hero buttons, the tabs and the content. Each part loads on its own, shows a loader after 100 ms and fades in. Back leaves the page from any zone.
_Avoid_: artist detail

**Music session**:
The one object that plays music: the server play queue, the window of it the TV holds, the current item and the audio player. It lives outside any screen, so music keeps playing across navigation. Starting a video, leaving the app and a user switch stop it.
_Avoid_: music player (the player is only the audio backend), now-playing (the screen in ticket 08)

**Play queue window**:
The part of a server play queue the TV holds: up to 50 items on each side of a center item (`GET /playQueues/{id}?window=50&center=…`). The music session reads a new window when the current item is within 10 items of its end.
_Avoid_: queue page

**Station**:
A radio station of a Music section: an item of the `hub.music.stations` hub with `radio: "1"`. It plays as a continuous queue that the server fills as it plays, so it has no end, no Shuffle and no Repeat. Mix Builders, which need Plex Pass, are not stations.
_Avoid_: mix, radio (alone)

**Chip**:
The one element at the top right of the music pages, Home and Search that shows what plays ("♪ title · artist", ❚❚ when paused), or the stored queue's track, or the message after playback errors. Up from the top of a page moves focus to it; Enter opens now-playing.
_Avoid_: mini player, now-playing bar

**Stored queue**:
The music session's note of the last queue (queue id, item, user, server, track, kind and source title). It lets the chip offer the queue after a relaunch, for the user and server that played it; another user's or server's is cleared.
_Avoid_: saved queue, history

**Credit**:
The artist a track names in its `originalTitle` when it differs from the album artist. Names compare by lower case, collapsed spaces, trim and dropping a leading "the ". The album page shows it right-aligned on the row, with an "Artists ›" button at the row's end. Never read from the track title.
_Avoid_: guest artist, featured artist

**Go to artist list**:
The overlay that OK on a row's "Artists ›" button opens. It lists the album artist first, then the credit names, with no repeats by the name compare. A credit that is one library artist ("DIO feat Deep Purple") is one name; any other credit splits on " feat ", " feat. ", " ft. ", " featuring ", " with ", " vs ", " & ", ", ", " / " and "; " (a comma inside a name splits wrongly). A name is looked up in the Artists library with `type=8&title={name}`, minus a leading "The ", and counts only when the name compare matches a result. Names not in the library are dimmed, marked "not in your library" and skipped by Up and Down. OK on a name opens its artist page; Back closes the list.
_Avoid_: artist menu, credit menu

**Square tile**:
The tile kind `square` that Music adds: 240 px by 240 px, six per row in a grid. Album, artist and track items use it.
_Avoid_: cover tile
