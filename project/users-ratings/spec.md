# Plex Home users and rating limits

Status: ready-for-agent
Size: M
Depends on: refactor slices 1, 2 and 3 in `project/refactor/spec.md` (JSDoc types, ambience restore, sign-in and connection). All three are merged: refactor tickets 12, 13 and 14 are resolved and `connection.js` is in the branch.

## Problem Statement

The app signs in as one Plex account and acts as that account for everyone in the house. A child who opens the app sees the parent's libraries, the parent's On Deck and the parent's watch history. Every play changes the parent's watch state. The parent cannot give a child a profile with a content-rating limit, and the household cannot keep separate watch histories on the TV.

Plex already has Plex Home: one full member plus managed users, each with an optional PIN and an optional content-rating limit. The app ignores all of it.

## Solution

After sign-in, the app shows a "Who is watching?" screen at every launch. It lists the users of the Plex Home. The viewer picks one with the remote. A user with a PIN asks for the PIN on an on-screen pad. A wrong PIN lets the viewer try again.

After the pick, the app acts as that user. Libraries, On Deck, search, watch state and progress reports all belong to that user. The Plex Media Server enforces the content-rating limit of a managed user, so the app adds no rating filter of its own.

Settings shows the active user and a "Switch user" row that returns to the same screen. The app asks for the PIN on every switch. It never stores a per-user token.

## User Stories

1. As a parent, I want the app to show who can watch when it starts, so that each person gets their own profile.
2. As a parent, I want each user shown with the Plex name and avatar, so that my children recognise their own profile.
3. As a child, I want to pick my profile with the arrow keys and Enter, so that I do not need a keyboard.
4. As a child, I want my profile to show my own On Deck and Continue Watching, so that I find my shows fast.
5. As a parent, I want my watch history to stay unchanged when a child watches, so that my On Deck stays correct.
6. As a parent, I want a profile with a content-rating limit to hide movies and shows above the limit, so that my child sees only suitable titles.
7. As a parent, I want the limit to apply in Home, Library, Search and Detail, so that no screen shows unsuitable titles.
8. As a parent, I want the limit enforced by the server and not by the app, so that I manage it in one place, the Plex settings.
9. As a parent, I want a PIN on my own profile, so that a child cannot open it.
10. As a parent, I want the app to ask for the PIN on every switch to a protected profile, so that a child cannot pick my profile after I leave the room.
11. As a viewer, I want a PIN pad with the digits 0 to 9 and a delete key, so that I can enter the PIN with the remote.
12. As a viewer, I want each digit shown as a dot as I enter it, so that others on the sofa do not read the PIN.
13. As a viewer, I want the app to check the PIN when I enter the fourth digit, so that I do not need to press a confirm key.
14. As a viewer, I want a clear "wrong PIN" message and an empty pad after a wrong PIN, so that I can try again.
15. As a viewer, I want Back on the PIN pad to return to the profile list, so that I can pick another profile.
16. As a viewer, I want a profile without a PIN to open with one Enter press, so that switching is quick.
17. As a viewer, I want a message when plex.tv is unreachable and a way to retry, so that I know the reason the list is empty.
18. As a viewer, I want a message when the app cannot reach the server for my profile, so that I know the problem is not my PIN.
19. As a parent, I want the app to remember the server I used, so that a profile switch does not ask me to pick a server again.
20. As a parent with several servers, I want the app to ask for a server only when the profile cannot reach the remembered one, so that I am not asked more than needed.
21. As a parent, I want Settings to show the active user, so that I know who the TV acts as.
22. As a parent, I want a "Switch user" row in Settings, so that I can change profile without restarting the app.
23. As a viewer, I want the app to leave the previous user's screens behind after a switch, so that Back never shows another user's titles.
24. As a parent, I want the previous user's cached Home content never shown to the next user, so that a child never sees titles from my cache.
25. As a returning user, I want my own Home to paint fast from my cache after I pick my profile, so that startup stays quick.
26. As a parent, I want the existing sign-in on my TV to keep working after the update, so that I do not link the TV again.
27. As a parent with no Plex Home set up, I want the app to skip the profile screen and open Home from cache as it does today, so that nothing changes for a single-user account, even with plex.tv down.
28. As a parent, I want a user who is removed from the Plex Home to see the profile screen on the next request, so that the app does not keep acting as that user.
29. As a parent, I want sign-out to remove the account token and every cache, so that the next owner of the TV sees nothing of mine.
30. As a parent, I want playback to report progress to the active user's history, so that Continue Watching is right for each user.
31. As a parent, I want HLS fallback and subtitle requests to use the active user's token, so that restricted users keep their limits during playback.
32. As a developer, I want the full member's token used only to list users and switch, so that every other request carries the active user's token.
33. As a developer, I want tokens kept out of the log, so that pasted TV logs are safe to share.
34. As a developer, I want the user flow tested against a fake Plex, so that PIN and 401 paths are checked without a TV.
35. As a developer, I want the picker and the PIN pad to follow the router's screen contract, so that Back, focus and unhandled keys work as on every other screen.
36. As a developer, I want the picker to reuse pooled DOM and animate only `transform` and `opacity`, so that it follows the performance rules of the 2018 TV.
37. As the household's helper, I want the README to say that a server setting can let LAN clients skip rating limits, so that I can fix a limit that does not apply.

## Implementation Decisions

**Terms.** Use the glossary words. A **Connection** now holds the account, the active Home user and the server. The glossary's Connection entry says a restart "goes straight to Home"; the first ticket edits that sentence to say a restart shows the user screen. Add these terms: **Account** (the full Plex Home member who signed the TV in with a **Sign-in code**), **Home user** (a user in that Plex Home, managed or full, that the app acts as) and **User PIN** (the PIN of a Home user; avoid bare "PIN", which the glossary reserves for the Plex API name of the Sign-in code). Avoid "profile" in code; it is fine in the UI.

**Tokens and storage.**
- The device stores one token for a Home account: the account token from the Sign-in code. Existing installs already hold it under the current token key, so no one signs in again.
- The active Home user's plex.tv token and server record (which holds the server access token) live in memory only. The switch path must not call the code that now writes `user` and `server` to the store. A restart always shows the user screen, so nothing else needs storing.
- The device stores the server's machine id from the last successful connection, to skip the Server pick (see below).
- Upgrade: an old install holds a saved `server` record with the account's access token and a saved `user`. `restore()` deletes both for a Home account the first time the user screen shows. It keeps them for a no-Home account.
- No Home: when `listUsers` reports no Home, the device stores a `noHome` flag. With the flag set, the account token acts as the user token, the saved `server` and `user` records stay (as today), and boot opens Home from cache and runs `verify` as it does now. `verify` also calls `listUsers` in the background; if a Home now exists, it clears the flag and opens the user screen. Sign-out clears the flag.
- A skip-login dev build (`DEV_SKIP_LOGIN`, token `lan-dev`) skips every step of this spec: no user list, no user screen, no account token logic. The release-over-dev wipe in boot stays.
- The account token is used for exactly two calls: list Home users and switch user. All other plex.tv and server calls use the active user's token.
- Cached Home content is keyed by Home user id and server id (today it is keyed by server id only, one entry). A switch never paints another user's cache. Sign-out clears every cache.
- The session object gains the active user id and the flags `restricted` and `protected`. `session.token` is the active user's token.

**Connection module (the one new seam).** It extends the `createConnection` factory from refactor slice 3 with two flows and keeps the same `onStatus` and `Flow` shapes:
- `listUsers()` returns the Home users (id, title, thumb, restricted, protected) using the account token. An empty list, or the Plex answer for "no Home", resolves as "no Home".
- `switchUser(user, pin, onStatus)` calls the plex.tv switch route with the PIN when the user is protected. It then passes the returned user token to the existing `chooseServer(token)` path, which already lists resources, uses each resource's access token on the server and connects.
- New statuses: `pin-needed {user}` (protected user and no PIN given), `wrong-pin {user}`, `switching {name}`. After these the existing statuses run (`finding-servers`, `pick`, `connecting`, `no-servers`, `failed`, `done`). `failed` and `done` stay final.
- Server choice: after a switch, connect to the remembered machine id if the user's resources include it. Otherwise connect to the only server, or give `pick` when there are several. This reuses the `reconnect` rule (same id, else first) for the first case and the existing `pick` for the rest.
- "No Home": the flow skips the user screen and treats the account token as the user token, as the app does today.
- The 401 path (today `verify` in boot sends every 401 to `signOut` and Login): a 401 from the server for the active user calls `reconnect`. A 401 or 403 from plex.tv for the user token sends the viewer to the user screen. A 401 from plex.tv for the account token calls `signOut` and sends the viewer to Login. Today every 401 goes to Login.
- `restore()` loads the account token and the `noHome` flag. With `noHome` set it also fills `session.user` and `session.server` from the store, as today. Without the flag it fills no active user. Boot sends a restored Home account to the user screen, a no-Home account to Home, and an empty store to Login.
- Launch means a cold start. `app/config.xml` sets `background-support="disable"`, so leaving the app ends it and the next open starts from boot. The app has no resume handler to change.

**plex.tv adapter.** The adapter gains `homeUsers(token)` and `switchUser(id, pin, token)`. The existing request helper parses JSON only. The v1 Home routes answer in XML, and a v2 users route may answer in JSON. The first ticket checks the v2 route against live plex.tv. If it returns JSON with the fields above, use it. If not, the adapter parses the XML itself and the parser needs no library. Either way the connection module sees plain objects.

**Screens.**
- A new user screen lists the Home users in one row of tiles (avatar, name, a lock badge on protected users, a restricted badge on managed users). It is a screen in the router's contract (`el`, `onKey`, `onShow`, `destroy`). It opens through the one module that opens screens.
- A PIN pad is a component of that screen: ten digit keys and a delete key in a focus grid, four dots, the `wrong-pin` message. The pad fills by arrows and Enter. Remote digit keys also enter digits when the input layer exposes them; this is optional.
- Back on the pad returns to the user list. Back on the user list does nothing at boot and returns to the previous screen when opened from Settings.
- When `done` arrives from boot, the screen opens Home. When it arrives from Settings, the screen resets the stack to Home so Back never reaches the previous user's screens.
- Avatars come from plex.tv. If the URL cannot be requested at the exact on-screen size, show the first letter of the name instead of a scaled large image.
- The status messages for `plex-unreachable`, `connecting`, `no-servers` and `failed` reuse the wording of the Login screen. The Server pick reuses the server list component.
- Settings gains the active user line and the "Switch user" row. Its sign-out row stays and also removes the account token.

**Rating limits.** The app adds no filter. It sends the active user's server token on every request, including image, timeline, HLS and subtitle requests, because AVPlay cannot send headers and the token also goes in the query string. The first ticket records the open checks on the real server (below) and writes the results in the README.

**Open checks on the real server (human work, not code).** Do these first, before the connection tests, and write the recorded response shapes into the fake Plex. Run the rating checks as a managed user with a limit and record pass or fail:
0. Does the plex.tv v2 Home users route return JSON, and what does it return for an account with no Plex Home?
1. Home hubs, On Deck and Continue Watching hide titles above the limit.
2. Search hides them.
3. Opening a title by its rating key directly (a stale Detail link) returns an error or empty result, not the title.
4. Library lists hide them.
5. Live TV is exempt (known; the app has no Live TV).
6. With the LAN in the server's "allowed without auth" list, the limit may not apply (one forum report). If it fails, the README tells the owner to remove the LAN from that list.
7. The wrong-PIN response code, the lockout after repeated wrong PINs and the user token's life are unknown. Record each and map each to a status.

**Performance.** The user screen is not on the scroll path. It follows the rules: `transform` and `opacity` only, no DOM nodes made during focus moves, no large repaint. No `__bench` gate applies. Check on the NU7090 that focus moves on the pad feel instant.

## Testing Decisions

**What a good test does.** It drives the public interface and checks what the viewer sees or what Plex receives. It does not read private state. A refactor that keeps behaviour must not break a test. Take expected values from the spec and from worked examples (a status list, a request with a given PIN), not from running the code.

**Seams.** One main seam and one thin second seam:
1. The connection module's public interface, with a fake `auth` adapter standing in for plex.tv and the server, an in-memory store and a fake clock. This is where nearly all behaviour is tested.
2. The user screen through the router's screen contract (`onKey` with actions, then check the rendered state), with a fake connection. Only focus, digit entry, delete, Back and message rendering are tested here.

Mock only: plex.tv and the server (the fake `auth`), the clock, the store. Do not mock the connection module in connection tests.

**Cases for the connection seam** (each written first, one at a time):
- `listUsers` returns users with the protected and restricted flags.
- "No Home" skips the user step and uses the account token.
- An unprotected user switches without a PIN and reaches `done`.
- A protected user without a PIN gives `pin-needed` and sends no switch request.
- A protected user with the right PIN reaches `done`; the switch request carried the PIN.
- A wrong PIN gives `wrong-pin`, writes nothing to the session or store, and a retry with the right PIN reaches `done`.
- After `done`, every later request carries the active user's token; the account token appears only in `listUsers` and `switchUser`.
- A remembered machine id connects without `pick`; a missing id with one server connects; several servers give `pick`.
- `cancel()` during a switch writes nothing and stops polling.
- A 401 from the server calls `reconnect`; a user-token 401 from plex.tv gives the user screen; an account-token 401 signs out.
- `restore()` loads the account token and leaves the active user empty; an existing store written by the old version restores with no migration.
- A switch changes the Home cache key; the new user does not read the old user's cache.
- Sign-out clears the account token and every cache.

**Cases for the screen seam:** arrows move focus across tiles; Enter on an unprotected user starts the switch; Enter on a protected user opens the pad; four digits submit once; delete removes one digit; `wrong-pin` clears the dots and shows the message; Back on the pad returns to the list; from Settings, Back on the list returns to Settings.

**Prior art.** `test/connection.test.mjs` (fake `auth`, in-memory store, fake clock, status lists), `test/login.test.mjs` (a screen driven through `onKey` with a fake connection), `test/router.test.mjs` (screen contract), `test/server.test.mjs` (requests carry the token). Importing a new module must stay free of side effects: `test/imports.test.mjs` covers it.

**Guards.** `./scripts/dev.sh ./scripts/check.sh` passes, including `tsc` with zero errors. Each new module has JSDoc types.

## Out of Scope

- A client-side rating filter. The server enforces limits.
- Creating or editing Home users, PINs or restriction profiles. Plex does this.
- Per-user token caching ("skip the PIN after the first time"). Decided against; the app asks for the PIN on every switch.
- Per-user app settings such as subtitle or audio language. Settings stay per device.
- Opening to the last active user without a screen. The user screen shows at every launch.
- Offline launch for a Home account. Today a restart works on the LAN with plex.tv down. With this feature the user list and the switch both need plex.tv, so a Home account shows a retry message when plex.tv is unreachable. A no-Home account keeps offline launch.
- Live TV.
- Photos, music, the playback info panel and library filters. They have their own specs.

## Further Notes

- This spec answers roadmap ticket 06 and the open decision on ticket 01 (ask the PIN on every switch). The roadmap map still needs its Decisions-so-far line.
- The loss of offline launch for Home accounts is a regression and a direct result of "ask the PIN on every switch" plus "picker at every launch". Caching a per-user token would avoid it and was rejected.
- Two choices go past the user's answers and are open to reversal: the "Switch user" row in Settings (without it, a switch needs an app restart), and the skip of the user screen for an account with no Plex Home. An account with a Plex Home of one user still sees a one-tile screen, as the "every launch" answer says.
- ADR 0001, 0003 and 0004 stay valid. Users are a change to the Connection, not a registry feature, so ADR 0003 does not block it. Items need no new adapter.
- Source of the Plex facts: roadmap ticket 01, findings in the local branch `research/plex-users-ratings`. Nothing in that research ran against a live server; the open checks above close that gap.
- Size M follows ticket 01: most work is the user screen, the PIN pad, the session split and the 401 path.
