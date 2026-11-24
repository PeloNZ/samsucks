# 19: Global Search music results

Status: ready-for-agent
Blocked by: 06, 13

## What to build

The global Search screen shows artist, album and track results. Enter on an artist or album opens its page. Enter on a track plays it. The Music tab has no Search tab (Q13).

- The music feature adds the three result types through `hubTypes` on the registry. `plex/server.js` does not hold a list of music types.
- Result rows use the square tile for albums and artists.
- A track result calls `POST /playQueues` with the track `uri`.

Spec: `project/music/spec.md` (Search, decision Q13).

## Acceptance criteria

- [ ] Tests are written and seen failing first: the registry exposes the three hub types; a search fixture with music hubs yields the three rows.
- [ ] Artist and album results open their pages; a track result plays.
- [ ] A search with no music hit shows no music row.
- [ ] The Music tab has no Search tab.
- [ ] The `music` ui-check scenario checks: a search returns an album, the album opens.
- [ ] Every new web API and CSS feature works in Chromium 56.
- [ ] `tsc -p jsconfig.json` has zero errors; `./scripts/dev.sh ./scripts/check.sh` passes.
