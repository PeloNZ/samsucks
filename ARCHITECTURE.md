# Architecture

SamSUCKS is a Plex client for Samsung Tizen TVs. The source is plain ES modules with no framework and no runtime npm dependency. `scripts/build.sh` bundles it with esbuild into one classic script for Chromium 56.

This file describes how the code is built. [CLAUDE.md](CLAUDE.md) holds the commands and rules. [GLOSSARY.md](GLOSSARY.md) defines the terms. [docs/adr/](docs/adr/) records the decisions.

Contents: [Layers](#layers) · [Boot](#boot) · [Keys and screens](#keys-and-screens) · [Session and connection](#session-and-connection) · [Plex hooks](#plex-hooks) · [Tizen hooks](#tizen-hooks-in-the-app) · [Tizen tooling](#tizen-tooling) · [Extension points](#extension-points) · [UI performance](#ui-performance)

## Layers

Code depends downward. Screens import `nav.js`, not each other. Feature modules are pure data and import nothing from the layers above them.

```mermaid
flowchart TD
  main["main.js"] --> app["app.js boot()"]
  app --> router["router.js<br/>screen stack"]
  app --> input["input.js<br/>key to action"]
  router --> screens["screens/*"]
  screens --> nav["nav.js<br/>screen id table"]
  nav --> screens
  screens --> ui["ui/*<br/>row, grid, tile, chip"]
  screens --> reg["features/registry<br/>movies-tv, music"]
  nav --> reg
  screens --> conn["connection.js<br/>session.js"]
  screens --> playback["playback/session.js"]
  screens --> music["music/session.js"]
  conn --> plex["plex/<br/>client, auth, server"]
  playback --> plex
  music --> plex
  playback --> platform["platform/<br/>tizen, player, capabilities"]
  music --> platform
  input --> platform
  conn --> store["util/store.js<br/>localStorage, ss. prefix"]
```

| Layer | Files | Role |
| --- | --- | --- |
| Entry | `main.js`, `app.js` | `boot()` wires everything in a fixed order. |
| Navigation | `router.js`, `nav.js`, `input.js` | Screen stack, route to screen, key to action. |
| Screens | `screens/` | One module per screen. |
| Features | `features/` | Data that says what each Plex item, section and hub type looks like and does. |
| Plex | `plex/` | plex.tv and Plex Media Server calls. |
| Platform | `platform/` | Every Tizen and Samsung API, with a desktop fallback. |
| Sessions | `session.js`, `connection.js`, `playback/`, `music/` | Who is signed in, and what plays. |
| UI | `ui/`, `library.js`, `present.js` | Pooled rows and grids, the chip, the backdrop. |
| Dev only | `dev/remote.js` | Loaded by dynamic `import()` behind `__DEV__`. |

Build globals `__DEV__`, `__DEV_HOST__`, `__DEV_PLEX_URL__` and `__VERSION__` are free globals set by `build.sh`. There is no config module. Code that depends on `__DEV__` is removed from release bundles.

## Boot

`boot()` in `app/js/app.js` runs these steps in this order. Each step needs the one before it.

```mermaid
sequenceDiagram
  participant M as main.js
  participant A as app.js boot()
  participant C as plex/client
  participant K as connection
  participant U as music session
  participant R as router
  participant I as input
  M->>A: boot()
  A->>A: initLog()
  A->>C: initClient({ store, device })
  Note over C: client ID read or made
  A->>K: restore()
  Note over K: session filled from store
  A->>U: initMusic({ getServer, getUserId, store, createAudio, ... })
  A->>A: registerKeys(registry.keys)
  A->>R: init(app el, global key, before-screen key)
  A->>I: initInput({ document })
  A->>A: HUD, dev remote (dev build only)
  A->>A: launch.start()
```

`launch.start()` (`launch.js`) picks the first screen:

| State | Screen |
| --- | --- |
| `session.token` and `session.server` (dev LAN shortcut, or an account with no Plex Home) | Home from cache, then `verify()` checks the server in the background. |
| `session.accountToken` only | User screen (`screens/users.js`, through `nav.showUsers`). |
| Nothing stored | Login. |

`verify()` calls `GET /identity` on the saved server. A failure calls `connection.reconnect()`, which re-resolves the server URI from plex.tv. A plex.tv 401 sends the viewer to Login. A 401 or 403 for a user token sends the viewer to the user screen. A 429 keeps Home.

A release build removes the dev LAN shortcut: token `lan-dev` signs out at start.

## Keys and screens

### Key path

`input.js` maps a key code to an action through `platform/tizen.js` and calls one handler. `router.init` sets that handler. The chain stops at the first stage that returns true.

```mermaid
flowchart LR
  key["remote or keyboard key"] --> input["input.js<br/>one arrow action per frame"]
  input --> before["before-screen<br/>musicKeys, chip.onKey"]
  before -->|not taken| topscreen["top screen onKey"]
  topscreen -->|not taken| globalkey["global<br/>registry.onKey, chip.takeUp"]
  globalkey -->|not taken| backq{"action is back?"}
  backq -->|yes| pop["router.back()<br/>exitApp on the last screen"]
```

- Arrow actions apply at most once per animation frame. Extra presses collapse.
- A held key adds `.fast` to `<html>` to shorten transitions. `isFast()` reads it.
- `inject(action)` sends a dev-remote key through the same path. It throws before `initInput`.
- `ui/chip.js` is the one chip element over every screen. It shows what plays, or the stored queue. A screen leaves Up unhandled at its top zone, and the global handler gives the chip focus. `router.onTopChange` refreshes it before each `onShow`.

### Screen contract

A screen is `{ el, onKey(action) -> bool?, onShow?, onHide?, destroy?, ambience?, name? }`.

- `push` hides the old top screen and shows the new one. `back` destroys the top screen and reveals the one below.
- Screens below the top stay in the DOM, hidden, so Back is instant and keeps scroll and focus.
- `replace` swaps the top screen. `reset` clears the stack (sign in, sign out, server switch).
- `onTopChange(fn)` runs before the new top screen's `onShow`.

### Routes

A route is `{ screen, item, opts? }`. `screen` is an id. `nav.js` holds the one table from id to constructor: `album`, `artist`, `detail`, `player`, `now-playing`, `library`, `music`, `playlist`. An unknown id logs a warning and opens nothing ([ADR 0006](docs/adr/0006-routes-name-screens-by-id.md)).

`nav.itemRoute(item, 'open' | 'play')` asks the registry for the item type's route. A `now-playing` route with an item means: start the music queue and stay on the screen. Only the chip opens Now Playing. The route calls `nav.pressPlay(source)`: for the source that plays, is paused or loads it calls `music.toggle()` (cancel the wait, resume or pause); for another source it starts that source through `playMusic`.

## Session and connection

`session.js` is a plain object, empty until `boot()` calls `connection.restore()`.

| Field | Meaning |
| --- | --- |
| `accountToken` | The full member's token. Only `listUsers` and `switchUser` use it. |
| `token`, `user`, `userId`, `restricted`, `protected`, `server` | The active Home user. Kept in memory. |

`connection.js` is the only writer of `session`. `signOut()` in `session.js` clears it. A user switch stores only the account token and `serverId` (the machine ID of the last connected server). After a switch it picks that server if the user's resources include it, else the only server, else it shows the picker.

`connection` runs flows. A flow reports statuses until it is cancelled or ends in `failed` or `done`. Screens draw the statuses. `ui/server-picker.js` is the pure-UI server list.

```mermaid
stateDiagram-v2
  [*] --> code: sign-in starts
  code --> finding_servers: PIN claimed
  code --> plex_unreachable: plex.tv fails
  finding_servers --> pick: several servers
  finding_servers --> connecting: one server
  finding_servers --> no_servers: none
  pick --> connecting: user chooses
  connecting --> done: URI reachable
  connecting --> failed: all URIs fail
  [*] --> switching: user switch
  switching --> pin_needed: user has a PIN
  pin_needed --> wrong_pin: PIN rejected
  pin_needed --> switching: PIN sent
  switching --> finding_servers: user token set
  failed --> [*]: route login or users
  done --> [*]
```

Status kinds: `code`, `plex-unreachable`, `switching`, `pin-needed`, `wrong-pin`, `finding-servers`, `pick`, `connecting`, `no-servers`, `failed`, `done`. A failed plex.tv call carries a `route` (`login` or `users`) that `launch.js` follows.

An account with no Plex Home skips the user screen: `useAccount()` uses the account token as the user token.

## Plex hooks

Three modules talk to Plex.

| Module | Talks to | Role |
| --- | --- | --- |
| `plex/client.js` | Both | `initClient({ store, device })`. `identity()` returns the `X-Plex-*` values. `request(url, opts)` adds them as headers, and `withQuery` adds them to URLs. AVPlay cannot send headers, so its URLs carry them as query parameters. Before init, `identity()` and `request()` throw. |
| `plex/auth.js` | plex.tv | PIN sign-in, user, Home users, user switch, server list, URI probing. |
| `plex/server.js` | One Plex Media Server | The `Server` class: library, hubs, search, metadata, play queues, timeline, scrobble, rate, transcode. |

`plex/xml.js` reads root attributes from XML answers.

### Sign-in and server connect

```mermaid
sequenceDiagram
  participant S as Login screen
  participant K as connection
  participant T as plex.tv
  participant P as Plex Media Server
  S->>K: start sign-in
  K->>T: createPin()
  T-->>K: id, code
  K-->>S: status code + QR URL
  loop every 2 s
    K->>T: checkPin(id)
  end
  T-->>K: account token
  K->>T: getUser(token)
  K->>T: homeUsers(token)
  alt Plex Home
    K-->>S: users screen
    S->>K: switchUser(id, pin)
    K->>T: switchUser(id, pin, token)
  end
  K->>T: getServers(token)
  T-->>K: resources
  K->>P: connect(resource): probe candidateUris by tier
  P-->>K: first URI that answers
  K->>K: write session and store
  K-->>S: status done
```

`candidateUris(resource)` groups connection URIs into tiers. `connect` probes the URIs of one tier in parallel and takes the first answer, then tries the next tier.

### Server calls (`plex/server.js`)

| Purpose | Call |
| --- | --- |
| Identity probe | `GET /identity` |
| Libraries, items, children | `/library/...`, `/library/metadata/{key}/children` |
| Home and Search | `/hubs`, `/hubs/search` |
| Playlists | `/playlists/{key}/items` |
| Play queue (music) | `POST /playQueues` |
| Timeline | `POST /:/timeline` |
| Watched, unwatched | `PUT /:/scrobble`, `/:/unscrobble` |
| Rating | `PUT /:/rate` (0 to 10, two per star) |
| Video transcode | `/video/:/transcode/universal/decision`, `start.m3u8`, `stop` |
| Audio transcode | `/audio/:/transcode/universal/decision`, `start.mp3`, `stop` |

A timeline report or a scrobble that fails never throws. Playback goes on without it. Hubs and search results pass through `keepHubs`, which asks the registry (`acceptsHub`, `acceptsSearchHub`), so the server module holds no list of video types.

### Video playback

`playback/session.js` has no DOM, router or screen. `screens/player.js` gives it a backend (`createPlayer`), the device capabilities and a listener.

```mermaid
sequenceDiagram
  participant Sc as screens/player.js
  participant B as playback/session.js
  participant Pol as playback/policy.js
  participant P as Plex Media Server
  participant AV as AVPlay or video
  Sc->>B: start(item, { offset })
  B->>P: metadata(item)
  B->>Pol: decideMode({ media, audioStream, subStream, caps })
  alt direct
    B->>AV: open(file URL) and prepare
  else hls
    B->>P: transcode decision
    P-->>B: ok
    B->>AV: open(start.m3u8 URL)
  end
  loop every 10 s
    B->>P: POST /:/timeline
  end
  AV-->>B: error in direct mode
  B->>P: transcode decision, once
  B->>AV: open(start.m3u8 URL)
  AV-->>B: ended
  B->>P: timeline stopped, scrobble
  B->>P: stopTranscode (hls only)
```

- `decideMode` picks direct play or HLS from the file, the chosen audio and subtitle streams and the device capabilities.
- One HLS fallback follows a direct-play error. A second failure calls `listener.onError`.
- A subtitle track change calls `selectStreams`. A change that needs a burned subtitle restarts as HLS.
- Embedded text subtitles come from the stream. Sidecar text comes from `server.sidecarText`. `player/subtitles.js` parses cues.
- `visibilitychange` on the player screen calls `playback.suspend()` and `resume()`.

### Music playback

`music/session.js` is the one music session. `initMusic(deps)` creates it, and `music` is its facade. It plays through `createAudioPlayer`.

```mermaid
sequenceDiagram
  participant N as nav.playMusic
  participant M as music/session.js
  participant P as Plex Media Server
  participant A as audio player
  N->>M: play({ kind, item })
  M->>P: POST /playQueues
  P-->>M: queue and first window
  M->>M: canPlay(item)? (musicDirectPlay)
  alt direct
    M->>A: open(part URL)
  else transcode
    M->>P: audio transcode decision
    M->>A: open(start.mp3 URL)
  end
  loop while playing
    M->>P: POST /:/timeline
  end
  A-->>M: ended
  M->>P: scrobble
  M->>P: read next window of the queue
  M->>M: store musicQueue for resume
```

- The session holds a window of the server queue and reads more near its end.
- Stations are continuous queues. Shuffle, repeat and rate go through the server.
- A stop the user asks for cancels a play that waits for its queue. A stop at the queue end does not.
- `state()` is `loading`, `playing`, `paused` or `stopped`. `loading` means a play waits for its queue; an old queue, if any, keeps playing until the new one arrives.
- `sourceKey(item)` names a queue source's item: its `ratingKey`, or its `key` for a station. `isSource(kind, key)` is true for the source that plays, is paused or loads (false for a missing key). `isPlayingSource(kind, key)` is the same and not paused: a Play button shows Pause then. `toggle()` is the one Play/Pause rule: loading cancels the wait, paused resumes, else pauses. The Play buttons (`nav.pressPlay`), the now-playing button and the Play/Pause key use it.
- A station tile shows the pause bars on its note mark while `isPlayingSource('station', key)` holds (`markTile`).
- `visibilitychange` with `document.hidden` stops music.
- `music/keys.js` `createMusicKeys(session, top)` maps media keys to the session; `top` is `router.top`. `onKey` runs before the top screen and takes the keys while music plays, is paused or loads (Pause and Play/Pause cancel a load), except when the top screen sets `ownsMediaKeys` (the video player). `onUnhandled` runs after the screens: with music stopped, Play or Play/Pause resumes the stored queue in place.
- `platform/capabilities.js` `musicDirectPlay(media, onTv)` decides which files play directly. The rest stream as a server MP3 transcode.

### Plex quirks

- PMS 1.42 returns 400 for `start.m3u8` unless `/video/:/transcode/universal/decision` ran for the same session first. Audio has the same rule.
- Send `X-Plex-Platform=Samsung`, not `Tizen`. `Tizen` selects the official app's server profile, which rejects these transcode requests.
- Samsung TVs from 2018 on cannot decode DTS. Plex copies the video and converts only the audio to AC3 5.1.

## Tizen hooks in the app

Every Tizen API call lives in `platform/`, in a `try` block, with a fallback for a desktop browser. `isTizen()` tests `window.tizen` at call time, so importing a module needs no `window`.

| Hook | API | File | Use |
| --- | --- | --- | --- |
| Remote keys | `tizen.tvinputdevice.getSupportedKeys`, `registerKeyBatch` | `platform/tizen.js` `registerKeys` | Registers media, colour, info, channel and digit keys, plus a feature's `keys`. Back, arrows, Enter and Exit always arrive. |
| Key codes | `KEYMAP`, `DIGITMAP` | `platform/tizen.js` `actionsFor` | Key code to action. Desktop keys mirror the remote. |
| Video | `webapis.avplay` | `platform/player.js` `createPlayer` | Hardware decode to the video plane under the web layer. Falls back to `<video>`. |
| Music | `webapis.avplay`, no display rect | `platform/player.js` `createAudioPlayer` | Audio-only AVPlay. Falls back to `<audio>`. |
| Device | `webapis.productinfo` | `platform/tizen.js` `deviceInfo`, `supports4K` | Model, name, UHD panel. |
| Codec table | `tizen.systeminfo.getCapability(platform.version)` | `platform/capabilities.js` | Picks the codec row for the TV's Tizen version. Unknown gives the 4.0 row. |
| Screen saver | `webapis.appcommon.setScreenSaver` | `platform/tizen.js` `setScreenSaver` | Off while video plays. |
| Exit | `tizen.application.getCurrentApplication().exit` | `platform/tizen.js` `exitApp` | Back on the last screen. |
| Lifecycle | `visibilitychange` | `screens/player.js`, `music/session.js` | Video suspends and resumes. Music stops. |
| WebAPIs script | `$WEBAPIS/webapis/webapis.js` | `app/index.html` | Tizen supplies this script at install. |

### AVPlay listener

`createPlayer` and `createAudioPlayer` take a listener. AVPlay calls `setListener` with `onbufferingstart`, `onbufferingcomplete`, `oncurrentplaytime`, `onstreamcompleted`, `onerror` and `onsubtitlechange`. The backend maps them to the listener the session gave. The `<video>` and `<audio>` backends give the same interface. A backend ignores events from an older open (a generation counter).

### Manifest (`app/config.xml`)

| Item | Value |
| --- | --- |
| App ID | `SamSucks01.samsucks` |
| `required_version` | 4.0 |
| Profile | `tv-samsung` |
| Privileges | `internet`, `tv.inputdevice`, `avplay`, `productinfo` |
| Settings | landscape, context menu off, background support off, `hwkey-event` on |

### Target

Tizen 4.0 and later. A 2018 TV runs Chromium 56, which has no ES modules, so the source runs on the TV only after bundling. esbuild lowers syntax and adds no polyfills. Check every new web API and CSS feature against Chromium 56. `app/js/vendor/qrcode.js` is third-party. Do not edit it.

In a desktop browser the UI zooms the 1920×1080 layout to fit the window (`fitWindow` in `app.js`) and uses `<video>` and `<audio>`.

## Tizen tooling

### Build and install

```mermaid
flowchart LR
  src["app/"] --> build["build.sh<br/>copy, esbuild iife chrome56,<br/>--define globals"]
  build --> out["build/app"]
  out --> package["package.sh<br/>tizen package, signing profile"]
  package --> wgt["build/samsucks.wgt"]
  wgt --> deploy["deploy.sh<br/>sdb connect, install, launch"]
  deploy --> tv["TV<br/>Developer Mode"]
  signing["signing.sh<br/>ensure_signing_profile"] --> package
```

| Script | Role |
| --- | --- |
| `build.sh [--dev]` | Writes `build/app`. Needs only esbuild. |
| `package.sh` | Signs `build/app` into `build/samsucks.wgt` with profile `TIZEN_SIGN_PROFILE` (default `samsucks`). Makes the profile from `TIZEN_AUTHOR_P12` when it is missing. |
| `deploy.sh [--dev] [--no-run]` | `build.sh`, `package.sh`, then `sdb` install and launch. |
| `setup.sh` | One time: Tizen CLI, TV discovery, signing certificate, `.env`. |
| `install-tizen.sh` | Installs the Tizen CLI at the version in `scripts/tizen-version`. |
| `check.sh [--fix]` | Biome, Chromium 56 syntax check, shellcheck, shfmt, unit tests, release and dev bundle checks. |
| `dev.sh` | Shell in the Ubuntu amd64 dev container. Starts `devserver`. |

An upgrade must use the same author certificate, or the app must be uninstalled first ([ADR 0005](docs/adr/0005-ci-signs-with-existing-author-certificate.md)). A release build needs no dev host once installed.

### CI

| Workflow | Trigger | Role |
| --- | --- | --- |
| `check.yml` | Pull request, push to `main` | Builds the dev image and runs `check.sh`. |
| `release.yml` | Tag `vX.Y.Z` | Requires the tag to equal the `config.xml` version. Runs `check.sh`, installs the Tizen CLI from cache, decodes the author certificate from secrets, builds, signs and publishes `samsucks.wgt`. |
| `tizen-cache.yml` | Push to `main` that changes the Tizen version files, weekly, manual | Saves the Tizen CLI install cache on `main` so tag runs can restore it. |

### Dev loop on the TV

A dev build polls `tools/devserver.mjs` (port 8790) on `DEV_HOST`.

```mermaid
sequenceDiagram
  participant H as host (curl, tveval.sh)
  participant D as devserver.mjs
  participant R as dev/remote.js on the TV
  participant I as input.inject
  R->>D: GET /cmd (long poll, 20 s)
  H->>D: GET /send?keys=down,enter
  D-->>R: [{ keys, gap }]
  R->>I: inject(action) for each key
  H->>D: GET /send?eval=document.title
  D-->>R: [{ eval }]
  R->>R: indirect eval
  R->>D: POST /log (result, perf samples)
  D->>D: append to build/tv.log
```

- `tools/tveval.sh` runs JS on the TV and prints the result. `__bench(keys, gap)` reports frame times. `__css(rule)` tests CSS live.
- `tools/remote.mjs` sends real remote keys over the TV websocket (`TV_REMOTE_TOKEN`).
- `tools/ui-check.mjs <scenario>` drives a dev build in headless Chromium at 1920×1080 with inline Plex fixtures. It aborts on any other request. `check.sh` does not run it.
- A release bundle holds no dev code. `check.sh` fails if one has `startDevRemote` or the devserver paths, or if a dev bundle lacks `startDevRemote`.
- `npm run tizen-skills` (`tools/install-tizen-skills.sh`) installs Samsung's Tizen skills, agents and hooks into `.claude/` at the commit pinned in `skills-lock.json`. Hooks go in `.claude/settings.local.json`. These are for the Claude Code agent. The app does not use them.

## Extension points

Each point is real code today. Tests replace the injected pieces with fakes. A module does no work on import (`test/imports.test.mjs`).

| Point | Where | What plugs in |
| --- | --- | --- |
| Feature module | `features/index.js`, `registry.js` | Item types, sections, hubs, tile kinds, remote keys, a key handler. |
| Screen id | `nav.js` `SCREENS` | A constructor for a new screen. |
| Key chain | `router.init(el, onGlobalKey, onBeforeScreenKey)` | Global and before-screen key handlers. |
| Top-screen hook | `router.onTopChange` | A listener that runs before each `onShow`. |
| Player backend | `platform/player.js` | `createPlayer` and `createAudioPlayer` return an object with one interface for AVPlay or HTML media. |
| Playback deps | `createPlayback(deps, listener)` | `server`, `createPlayer`, `caps`, `timers`, `id`, `muteTimeline`, `supports4K`. |
| Music deps | `createMusicSession({ getServer, getUserId, store, createAudio, doc, timers, canPlay })` | Server, store, audio player and clock. |
| Connection deps | `createConnection({ auth, store, timers })` | plex.tv module, store, clock. |
| Launch deps | `createLaunch({ session, connection, signOut, go })` | Where each outcome sends the viewer. |
| Client deps | `initClient({ store, device })` | Store and device info. |
| Build globals | `build.sh --define` | `__DEV__`, `__DEV_HOST__`, `__DEV_PLEX_URL__`, `__VERSION__`. |

### Feature modules

A feature module is pure data and pure functions. It imports no screen, router, session or DOM. `features/index.js` lists the modules in nav order and `createRegistry` builds the one `registry`. A clash between two features (item type, section type, hub type, tile kind, sort key, filter id) throws at load. Every build ships every feature. There are no runtime plugins and Plex is the only source (ADRs [0001](docs/adr/0001-build-time-feature-modules.md), [0003](docs/adr/0003-defer-feature-registry-until-second-feature.md), [0004](docs/adr/0004-plex-only-item-model.md)).

```mermaid
classDiagram
  class Feature {
    id
    kinds
    types
    sections
    hubTypes
    searchHubTypes
    keys
    onKey(action)
  }
  class TypeEntry {
    art(item, kind)
    title(item, kind)
    subtitle(item)
    badge(item)
    look(item)
    metaLead(item)
    metaExtent(item)
    rowKind
    open(item) Route
    play(item, opts) Route
  }
  class SectionEntry {
    itemType
    noun
    nounOne
    kind
    screen
    sorts
    filters
    views
  }
  class TileKind {
    w
    h
    cols
  }
  class RemoteKey {
    name
    code
    action
  }
  class Route {
    screen
    item
    opts
  }
  Feature "1" --> "*" TypeEntry : types
  Feature "1" --> "*" SectionEntry : sections
  Feature "1" --> "*" TileKind : kinds
  Feature "1" --> "*" RemoteKey : keys
  TypeEntry ..> Route : open and play return
  SectionEntry --> TileKind : kind
```

`movies-tv.js` and `music.js` are the two modules. The core tile kinds (`poster`, `wide`, `grid`, `episode`) are fixed. A feature cannot redeclare them.

`present.js`, `plex/server.js`, `nav.js`, `ui/` and the library and search screens ask the registry. They hold no list of video types.

| Registry call | Used by |
| --- | --- |
| `type(itemType)` | Tiles, `nav.itemRoute`, detail screens. |
| `section(dir)`, `acceptsSection(dir)` | Home and the library list. |
| `sectionWithView(itemType)` | Music tabs that list albums (9) and artists (8). |
| `acceptsHub(hub)`, `acceptsSearchHub(hub)` | Home and Search through `keepHubs`. |
| `kinds` | `ui/row.js`, `ui/grid.js`, and the image size sent to Plex. |
| `keys` | `registerKeys`. |
| `onKey(action)` | The global key handler. The first true wins. |

### Library state

`library.js` `createLibrary` holds the state of one library grid: view, saving, pages, letters and the filter panel draft. Its server, store, item type, sorts and filters are arguments. `screens/library.js` (Movies and TV) and the Music Albums and Artists tabs draw it with `ui/library-parts.js`.

### Worked example: a Photos feature

This feature does not exist. The example shows which files change.

```mermaid
flowchart TD
  feat["features/photos.js<br/>types: photo, photoalbum<br/>sections: photo<br/>kinds: photo tile size"] --> idx["features/index.js<br/>import and add to the createRegistry list"]
  feat -->|"open route names screen id photo-album"| nav["nav.js SCREENS<br/>photo-album: PhotoAlbumScreen"]
  nav --> scr["screens/photo-album.js<br/>screen contract"]
  idx --> reg["registry"]
  reg --> home["Home, Search, library list<br/>show the new types with no other change"]
  feat --> keys["keys: extra remote keys, if any"]
```

1. Add `features/photos.js` with `types`, `sections` and any `kinds`. Its `open` returns `{ screen: 'photo-album', item }`.
2. Add one import and one list entry in `features/index.js`.
3. Add the screen in `screens/` and one `'photo-album'` line in `nav.js` `SCREENS`.
4. Add a unit test for the module with `createRegistry` (see `test/features.test.mjs`).

Home, Search and the library list pick up the new types through the registry.

## UI performance

The TV CPU is slow. The README records measurements.

- `ui/row.js` and `ui/grid.js` are virtualized. They reuse a fixed pool of tiles (`ui/pool.js`, `ui/tile.js`) and move the track by `transform`. The focus ring stays still and content slides under it.
- `ui/backdrop.js` draws the background as a 2×2 WebGL texture.
- `util/dom.js` `place(parent, el, on)` puts an element in a parent or takes it out, and a call that changes nothing touches nothing.
- `ui/images.js` requests images at the exact on-screen size, which comes from the tile kind.
- Every tile holds a note mark (`.tile-note`) for the album that holds the current track (`music.currentAlbumKey()`). A tile sets it when it binds an item (`markTile`). A screen that shows album tiles calls `markPlaying()` on its rows, grids, strip and card from `music.onChange`, and stops listening in `destroy`.
- Animate only `transform` and `opacity`. Do not repaint large areas. Do not create DOM nodes while scrolling.
- Measure a UI change on the TV with `__bench` before and after.

## Further reading

- [CLAUDE.md](CLAUDE.md): commands, build, performance rules, Plex quirks.
- [GLOSSARY.md](GLOSSARY.md): terms.
- [docs/adr/](docs/adr/): decisions 0001 to 0006.
- [README.md](README.md): measurements and install.
