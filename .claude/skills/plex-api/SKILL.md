---
name: plex-api
description: Plex Media Server (PMS) and plex.tv API for building Plex clients. Use for libraries, metadata, hubs, search, playback (timeline, scrobble, rating, transcode), play queues, playlists, sign-in, Home users and server discovery. Looks up the official OpenAPI spec offline and calls a live server read-only.
---

# Plex API

Source: the official PMS spec (`spec/openapi.json`, version 1.2.3, taken from developer.plex.tv/pms on 2026-11-23). Plex publishes no `llms.txt` and no spec file URL. `scripts/fetch-spec.mjs` reads the spec out of the docs page.

The spec does not cover plex.tv sign-in beyond prose, Plex Home or server discovery. `references/plex-tv.md` does.

## Find an operation

Do each step. Never read `spec/openapi.json` whole: it is 1 MB.

1. Search `references/index.md` for a keyword (one line per operation, grouped by tag). Example: `grep -i scrobble references/index.md`.
2. Run `node scripts/op.mjs <operationId>`. It prints parameters (name, location, type, required, default) and response fields.
   - `op.mjs "GET /hubs/search"` finds by method and path. `op.mjs <word>` lists matches.
   - Response fields name their schemas (`Metadata: metadata[]`). `op.mjs --schema metadata` prints that schema. `--depth n` goes deeper.
3. Read a guide section when the task uses its concept. `references/guide/README.md` lists them: `headers`, `pagination`, `types`, `media-queries`, `profile-augmentations`, `metadata-response`, `media-providers`, `authenticating-with-plex` and more.
4. Use only parameters that `op.mjs` printed. An endpoint that is not in the index is not part of the contract (spec, "Paths and Keys"). Mark such use as unofficial.

Done: each endpoint and parameter in your answer or code appears in `op.mjs` output, or is marked unofficial.

## Request basics

- Base URL: `http(s)://<host>:32400`. Take real URLs from plex.tv `resources` (`references/plex-tv.md`).
- Send `Accept: application/json`. The default answer is XML.
- Send these headers (or the same names as query parameters; use query parameters when the player cannot set headers):

| Header | Value |
| --- | --- |
| `X-Plex-Client-Identifier` | Random ID. Make it once, store it, reuse it. Required. |
| `X-Plex-Token` | Token from plex.tv. Required for almost every call. |
| `X-Plex-Product` | Your app name. Users see it in their device list. |
| `X-Plex-Version` | App version. |
| `X-Plex-Platform`, `X-Plex-Platform-Version` | Platform name and version. |
| `X-Plex-Device`, `X-Plex-Device-Name` | Device model and a friendly name. |

- `key` values in answers are relative URLs. `/library/sections` + `home` is `/library/sections/home`. A key that starts with `/` replaces the path. A full URL is used as is.
- Item types are numbers in some parameters: movie 1, show 2, season 3, episode 4, artist 8, album 9, track 10, playlist 15, collection 18 (`guide/types.md`).
- Page a list with the headers `X-Plex-Container-Start` and `X-Plex-Container-Size`. Send both. Check the answer: it may not be paged. Read `totalSize` from the `MediaContainer` (`guide/pagination.md`).
- Streaming and artwork resizing are in the `Transcoder` tag (`grep -A8 '## Transcoder' references/index.md`).

## Check a real response

`node scripts/call.mjs </path> [key=value ...]` sends a GET to a live server and prints JSON.

- Set `PLEX_SERVER_URL` (for example `http://192.168.1.10:32400`) and `PLEX_TOKEN` in the environment. `--url` replaces the base URL.
- The tool sends GET only and refuses other methods.
- Arrays show 3 items (`--max n`, or `--raw` for all). Token fields print as `[redacted]`.
- Use it to confirm a field name or a status code before you code against it.

## Refresh the spec

Run `node scripts/fetch-spec.mjs && node scripts/build-refs.mjs`. Commit the changed `spec/` and `references/` files. `fetch-spec.mjs` exits with an error when the docs page format changes. Fix the extraction then; do not hand-edit generated files.
