# 01: Live Plex checks for sort direction and filters

Status: ready-for-human
Blocked by: None (can start immediately)
Parent: `project/library-filters/spec.md`

## What to build

Run the open checks against the real server and record each result in this file under `## Answer`. Use a wizard script like `scripts/plex-checks-wizard.sh` so the human only does the steps the script cannot. Run the rating checks as a managed user with a content-rating limit.

The recorded response shapes become the fake Plex for tickets 02 to 06. Invent ids, names and tokens in the record; keep the shapes real.

Checks:

1. The accepted `sort` form with a direction (`field:asc`, `field:desc`) for title, added, release date and rating, on a movie section and a TV section.
2. The filter parameters on the section items route: unwatched, genre, content rating and collection. Record the exact names and the value each one takes (a key, a title or an id).
3. The value-list routes for genre, content rating and collection: URL, response shape, and the field that carries the value to send back.
4. Does a managed user's content-rating limit shorten the genre and rating lists? Check on this server, with the LAN in and out of the server's "allowed without auth" list.
5. Does `totalSize` match the filtered result? Does an empty result return `size: 0` with no `Metadata`?
6. TV sections: what "unwatched" means (no unwatched episodes left, or not started). Record which, in one line, for the panel text.
7. Does the first-character route (`firstCharacter`) honour the filters? Letter jump must match the filtered grid.

## Acceptance criteria

- [ ] A wizard script runs checks 1 to 7 and writes the raw responses to `build/`.
- [ ] Each check has an answer in this file, with the response shape.
- [ ] The fixtures for the fake Plex are saved under `test/` in the form the later tickets read.
- [ ] Anything that differs from the spec is listed under "Differences from the spec".
