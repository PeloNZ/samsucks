# 01: Probe the artist and album calls; save fixtures

Status: ready-for-human
Blocked by: None (can start immediately)
Spec: `project/music-artist-album/spec.md`
User stories: none (supports all)

## What to build

Run every read-only call in the spec's Data section against the live server, with the `plex-api` skill, for the four test artists (Smashing Pumpkins 30087, Black Sabbath 25444, Chelsea Wolfe 26788, AGONICA 21776) and the credit albums in `project/music/artist-page-brief.md` (DIO "Country Girl", Health "Free To Die", "Puscifier Feat. …"). Save trimmed answers under `test/fixtures/music/`. Answer the three open questions in `project/music/probe.md` and in the spec's Further Notes.

This ticket is ready-for-human because the calls need the live server and the repo `.env`, which the agent sandbox cannot read.

## Acceptance criteria

- [ ] Fixtures exist for: artist detail with `includeStations=1`; popular tracks; most played; albums (type 9) per artist; every format and subformat tag list and the per-id album calls; library similar artists; album detail; one album-style call; the brief's credit tracks.
- [ ] No fixture holds a token, server URL, user name or play history. The exception: Most played fixtures keep `viewCount`.
- [ ] Open question 1 answered: does `/library/sections/{id}/all?type=8&title={name}` find an artist, and does `title` match a substring?
- [ ] Open question 2 answered: does an artist style id filter the Artists library?
- [ ] Open question 3 answered: are tag ids shared between the artist and album item types?
- [ ] `probe.md` records every call and answer. The spec's Further Notes state the three answers.
- [ ] If a probe fails, this ticket edits the tickets that depend on it: 07 (style filter on Artists) and 13 (name lookup).

## Notes

Probe work: tests skipped, no app code.
