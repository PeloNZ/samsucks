# Photos: Plex API and Tizen limits

Source: `research/music-photo-playback.md` on local branch `research/music-photo-playback`, split for photos. Ticket: `project/roadmap/issues/02-music-photo-playback-tizen.md`.

Nothing here was run on a TV. Every TV behaviour comes from Samsung docs, forum posts or other projects. Section "Not verified" lists what to test first.

## Short answer

- Photos are size M. They need no AVPlay. The work is a browse view, a full-screen viewer and a slideshow built from server-resized JPEGs.
- The library, search, nav and tile code only know `movie`, `show`, `episode`, `season` and `clip` today.
- Photos can ship before music. They need the item adapter work and none of the playback-session work.

## Plex API calls

Paths and fields come from python-plexapi unless marked otherwise. All calls use the existing `Server.get`, `Server.url` and `Server.image` helpers.

Library type for photos is `photo`. Numeric item types: photo 13, photoalbum 14.

| Need | Call |
|---|---|
| List photo sections | `GET /library/sections`, keep `type === 'photo'` |
| Albums and photos in a section | `GET /library/sections/{id}/all` with `type=14` for albums, `type=13` for photos |
| Contents of an album | `GET /library/metadata/{albumKey}/children` (returns child albums and photos) |
| Photo fields | `title`, `originallyAvailableAt`, `year`, `parentTitle`, `parentKey`, `thumb`, `Media[0].Part[0].key` (original file). python-plexapi also lists camera fields on `Media`: `aperture`, `exposure`, `iso`, `lens`, `make`, `model`. Width and height are on `Media` in the JSON (not confirmed here). |
| Thumbnail for a grid | Existing `Server.image(thumb, w, h)` |
| Full-screen image | `Server.image(Media[0].Part[0].key, 1920, 1080, { format: 'jpeg' })`, which calls `/photo/:/transcode`. Plex lists `GET Transcode an image` in its docs index. Using `Part.key` as the `url` is a plan, not a confirmed call. Test it. |
| Videos inside photo libraries | They arrive as `clip`. `nav.js` already plays `clip`. |

The server resizes every image, so the TV never decodes a 20 MB original. This is the same rule `CLAUDE.md` gives for posters.

## Screen saver

- Plex forum (thread 901407): a Samsung TV starts its screen saver about 2 minutes into a Plex photo slideshow. A slideshow must call `setScreenSaver(false)`. `screens/player.js` already does this for video, through `setScreenSaver` in `platform/tizen.js`.
- Samsung guide: use `webapis.appcommon.setScreenSaver()`. If the TV setting "Auto Protection Time" is off, the calls do nothing.
- A Samsung forum thread reports the screen saver callback fires on Tizen 5.5 and 6.5 but the screen saver never shows. Not Tizen 4. Not verified here.

## Gaps and risks

1. Slideshow memory: decode one image on screen and one preloaded. Use opacity cross-fades only. Never animate size (the repo's performance rules).
2. Photo originals can be HEIC or RAW. The server transcode to JPEG avoids Chromium 56 decode limits (inference).

## What changes in today's code

ADR 0004 says new types add "one adapter entry for art, title, subtitle, badge, open and play".

| Area | Today | Change |
|---|---|---|
| `plex/server.js` | `sections()` keeps only `movie` and `show`. `SUPPORTED_HUB_TYPES` has video types only. | Keep `photo` sections. Add hub types. `children()` already works for albums. |
| Item adapters (ADR 0004) | Type checks are spread over `nav.js`, `home.js`, `detail.js`, `search.js`, `library.js`, `ui/tile.js`. | Add adapter entries for `photoalbum` and `photo`. |
| `nav.js` | `openItem` pushes `DetailScreen`; `playItem` pushes `PlayerScreen`. | Route `photo` to the photo viewer. Route `photoalbum` open to a grid screen. |
| New screens | none | Photo grid, photo viewer (slideshow later). |
| `platform/tizen.js` | `setScreenSaver` helper exists. | No change. |

## Effort: M

- No AVPlay. The viewer is `<img>` elements fed by `Server.image()`.
- New: photo section in the library list, album grid, viewer with left and right, slideshow timer, cross-fade, screen saver off.
- Uses the `children` call and the grid that exist.
- Risks are small: image size choice, slideshow memory, HEIC.

## Not verified (test or read next)

- `/photo/:/transcode` with `url` set to `Part.key`, and the `Media` width and height fields in photo JSON.
- How the screen saver treats a still image on the NU7090.
- Full-screen decode time on Chromium 56 (measure photo-to-photo on the TV).
- Plex's official page for each endpoint (only the index at developer.plex.tv/pms was read).
