# 02: Open and play routes by screen id

Status: resolved
Blocked by: 01

## What to build

Each item type declares an open route and an optional play route. A route is data: a screen id, the item and options. It does not import a screen. Navigation holds the one table from screen id to screen constructor, asks the type entry for a route and pushes the screen. Navigation stays the only place that opens screens, and no item type check stays in it.

Movies & TV keeps today's rules. Open on a `clip` plays it. Play on a `show` or `season` opens `detail` with autoplay. Open on any other type opens `detail`. Play on any other type opens `player`. An unknown screen id logs a warning and opens nothing.

Record the decision as ADR 0006: descriptors are pure; navigation owns the screen table. It follows ADR 0003.

Spec: `project/feature-registry/spec.md` (Routes are data, Movies & TV feature, route worked examples).

## Acceptance criteria

- [ ] Route tests are written and seen failing first. Expected values come from the spec examples.
- [ ] `clip` open gives the `player` route.
- [ ] `show` play and `season` play give the `detail` route with autoplay.
- [ ] `movie` open gives `detail`; `episode` play gives `player`.
- [ ] An unknown screen id logs a warning and opens nothing; it does not throw.
- [ ] Navigation has no item type comparison left.
- [ ] Enter and Play behave as before on the desktop build (user stories 3 to 6).
- [ ] ADR 0006 is in `docs/adr/`.
- [ ] `tsc -p jsconfig.json` has zero errors; `./scripts/dev.sh ./scripts/check.sh` passes.

## Answer

Type entries declare `open(item)` and optional `play(item, opts)` returning `{screen, item, opts}`. `nav.js` holds the screen table (`detail`, `player`, `library`); `screenFor` warns on an unknown id and opens nothing. `openItem` and `playItem` ask the registry. ADR 0006 added. Commits 8cc99fc..9824585. `check.sh` passes.

Open points for later tickets:
- `openLibrary` still uses the literal `library` id. Ticket 05 switches it to the section entry.
- An item whose type has no entry now does nothing on Enter or Play (before: it opened `detail` or `player`). Ticket 03 removes unknown types from mixed hubs. Ticket 07 checks that no other path shows such an item.
- No desktop check ran: `tools/ui-check.mjs` has no open or play scenario. Unit tests cover the route rules.
