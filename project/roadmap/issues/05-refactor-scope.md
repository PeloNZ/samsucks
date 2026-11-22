# Item-presentation and playback-session refactors: scope

Type: grilling
Status: resolved
Blocked by: 02

## Question

What do the item-presentation and playback-session refactors cover? ADR 0003 says music and photos wait for them. Read `notes/architecture-deepening.md` and ADR 0003 first. What is the size (S/M/L)?

## Answer

Moved to its own map: `project/refactor/map.md`. It covers item presentation, the playback session, sign-in and connection, the tile pool, screen data loading, ambience restore, `init()` at boot and JSDoc types. All feature work waits for its slices. Sizes come from `project/refactor/spec.md`.
