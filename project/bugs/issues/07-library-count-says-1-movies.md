# Library count reads "1 movies" and "1 shows"

Status: ready-for-agent
Category: bug
Source: manual TV test of `dev-library-filters` (dev build 0.1.0, real Plex server)

## Agent brief
**Problem:** `app/js/screens/library.js:209` builds the count as `res.total + ' ' + entry.noun`. `noun` is the plural (`'movies'`, `'shows'` in `app/js/features/movies-tv.js:35-36`). A filter that leaves one item shows "1 movies" or "1 shows".

**Verified:** On TV, Movies with Approved rating showed `1 movies`. TV Shows with Unwatched, Action and TV-14 showed `1 shows`.

**Required behaviour:**
- A total of 1 shows "1 movie" or "1 show". Every other total, including 0, keeps the plural: "0 movies", "226 movies".
- The feature module stays pure data. Add a singular form to the section type (for example `nounOne`) in `registry.js` and `movies-tv.js`. Do not strip a trailing `s` in the screen.

**Acceptance:**
- A failing test first: the count text for totals 0, 1 and 2, for movies and shows.
- `./scripts/dev.sh ./scripts/check.sh` passes.
- `node tools/ui-check.mjs library` passes.

## Answer
Each section entry now has a required `nounOne`; the count uses it when the total is 1 (`library.js`). Commits `c5c7303` (test) and `46cef29` (fix), merged in `0649c13`. A section that omits `nounOne` fails `tsc` in `check.sh`; no runtime check was added, because the registry tests use partial entries.
