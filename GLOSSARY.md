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

**Library view**:
The sort and filter state of one library: sort field, direction and filter values. It is saved per user, server and library.
_Avoid_: library state, library settings

## Music

**Music tab**:
The screen that opens from a Music library in the Home top bar. It has a tab bar over one pooled grid. The built tabs are Albums and Artists; Back returns to the main Home.
_Avoid_: Music screen (the code name), music library page

**Music section**:
A Plex library of section type `artist`. Audiobook libraries have the same type and show as music. The main Home shows no music rows.
_Avoid_: artist library

**Album page**:
The screen that opens from an album tile. It shows the cover, title, "Artist · year", Play, Shuffle and a pooled track list. The playing track's row has a marker.
_Avoid_: album detail

**Music session**:
The one object that plays music: the server play queue, the window of it the TV holds, the current item and the audio player. It lives outside any screen, so music keeps playing across navigation. Starting a video, leaving the app and a user switch stop it.
_Avoid_: music player (the player is only the audio backend), now-playing (the screen in ticket 08)

**Play queue window**:
The part of a server play queue the TV holds: up to 50 items on each side of a center item (`GET /playQueues/{id}?window=50&center=…`). The music session reads a new window when the current item is within 10 items of its end.
_Avoid_: queue page

**Square tile**:
The tile kind `square` that Music adds: 240 px by 240 px, six per row in a grid. Album, artist and track items use it.
_Avoid_: cover tile
