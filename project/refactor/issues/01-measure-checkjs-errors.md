# Measure `tsc --checkJs` errors on current code

Type: task
Status: open
Blocked by: none

## Question

How many errors does `tsc --checkJs --noEmit` report on `app/js` with `lib: ["ES2017", "DOM"]` and a minimal `jsconfig.json`? Run it in a throwaway copy or the dev container with a pinned `typescript` version; do not commit config. Record the version, the command, the error count total and per file, and the error kinds that dominate. ADR 0002 sets the approach; this task gives the numbers ticket 07 needs.
