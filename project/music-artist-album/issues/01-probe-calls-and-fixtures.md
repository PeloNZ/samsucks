# 01: Probe the artist and album calls; save fixtures

Status: resolved
Blocked by: None (can start immediately)
Spec: `project/music-artist-album/spec.md`
User stories: none (supports all)

## What to build

Run every read-only call in the spec's Data section against the live server, with the `plex-api` skill, for the four test artists (Smashing Pumpkins 30087, Black Sabbath 25444, Chelsea Wolfe 26788, AGONICA 21776) and the credit albums in `project/music/artist-page-brief.md` (DIO "Country Girl", Health "Free To Die", "Puscifier Feat. …"). Save trimmed answers under `test/fixtures/music/`. Answer the three open questions in `project/music/probe.md` and in the spec's Further Notes.

This ticket is ready-for-human because the calls need the live server and the repo `.env`, which the agent sandbox cannot read.

## Acceptance criteria

- [x] Fixtures exist for: artist detail with `includeStations=1`; popular tracks; most played; albums (type 9) per artist; every format and subformat tag list and the per-id album calls; library similar artists; album detail; one album-style call; the brief's credit tracks.
- [x] No fixture holds a token, server URL, user name or play history. The exception: Most played fixtures keep `viewCount`.
- [x] Open question 1 answered: does `/library/sections/{id}/all?type=8&title={name}` find an artist, and does `title` match a substring?
- [x] Open question 2 answered: does an artist style id filter the Artists library?
- [x] Open question 3 answered: are tag ids shared between the artist and album item types?
- [x] `probe.md` records every call and answer. The spec's Further Notes state the three answers.
- [x] If a probe fails, this ticket edits the tickets that depend on it: 07 (style filter on Artists) and 13 (name lookup).

## Notes

Probe work: tests skipped, no app code.

## Answer

The user ran `build/probe-artist.mjs` and `build/probe-artist-2.mjs` (GET only; the agent sandbox cannot read `.env`): 139 calls, all 200. Fixtures: `test/fixtures/music/artist-album/` (table in `test/fixtures/music/README.md`). Calls and findings: `project/music/probe.md`, "Artist and album pages".

1. `type=8&title={name}` finds artists; `title` matches a substring without case. Remove a leading "The " before the call ("The Smashing Pumpkins" finds nothing). Ticket 13 is edited to say so.
2. An artist style id filters the Artists library. Ticket 07 needs no change.
3. Tag ids are shared between artist and album item types.

Other findings for later tickets: Chelsea Wolfe has no Radio and no library similar artists but 30 `Similar[]` names; AGONICA has no `UltraBlurColors`. The encoded `ratingCount%3E=1` and `viewCount%3E=1` filters work.
