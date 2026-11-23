# 01: Live Plex checks for Home users and rating limits

Status: ready-for-human
Blocked by: None (can start immediately)
Parent: `project/users-ratings/spec.md`

## What to build

Run the open checks 0 to 7 from the spec against the real server and plex.tv. Record each result in this file under `## Answer`. Run the rating checks as a managed user with a content-rating limit.

The recorded response shapes become the fake Plex used by tickets 02 to 09.

## Acceptance criteria

- [ ] Check 0: the plex.tv v2 Home users route. Record whether it returns JSON with id, title, thumb, restricted and protected. Record the answer for an account with no Plex Home.
- [ ] Checks 1 to 4: Home hubs, On Deck, Continue Watching, Search, a direct open by rating key, and library lists. Record pass or fail for each.
- [ ] Check 6: with the LAN in the server's "allowed without auth" list, record whether the limit still applies.
- [ ] Check 7: record the wrong-PIN response code, the lockout after repeated wrong PINs, and the user token's life. Map each to a status.
- [ ] Add a response sample for each plex.tv route to this file.
- [ ] README states that a server setting can let LAN clients skip rating limits, and how to fix it.

## Answer

Captured 2026-11-22 against live plex.tv (the capture script is replaced by `scripts/plex-checks-wizard.sh`), on an account with a Plex Home of 4 users. Ids, names, tokens and hashes below are invented; the shapes are real. Checks 1 to 6 and the no-Home answer are not done yet.

### Check 0: Home users route

- `GET https://plex.tv/api/v2/home/users` returns JSON (`200`, `application/json`). Use it. It has `id`, `uuid`, `title`, `thumb`, `restricted`, `protected`, `admin`, `restrictionProfile`.
- The JSON has a `pin` field on protected users: a hash. Do not read, store or log it.
- `GET https://plex.tv/api/home/users` (v1) returns XML with the same fields. Not needed.
- No-Home account: not checked.

```json
{"id":1,"name":"example's home","guestUserID":2,"guestEnabled":false,"subscription":false,
 "users":[
  {"id":11,"uuid":"aaaaaaaaaaaaaaaa","title":"Parent","username":"parent","friendlyName":"Parent",
   "thumb":"https://plex.tv/users/aaaaaaaaaaaaaaaa/avatar?c=1","hasPassword":true,"restricted":false,
   "restrictionProfile":null,"admin":true,"guest":false,"protected":true,"pin":"<hash>"},
  {"id":12,"uuid":"bbbbbbbbbbbbbbbb","title":"Kid A","username":null,"friendlyName":"Kid A",
   "thumb":"https://plex.tv/users/bbbbbbbbbbbbbbbb/avatar?c=1","hasPassword":false,"restricted":true,
   "restrictionProfile":null,"admin":false,"guest":false,"protected":true,"pin":"<hash>"},
  {"id":13,"uuid":"cccccccccccccccc","title":"Kid B","username":null,"friendlyName":"Kid B",
   "thumb":"https://plex.tv/users/cccccccccccccccc/avatar?c=1","hasPassword":false,"restricted":true,
   "restrictionProfile":"older_kid","admin":false,"guest":false,"protected":false}]}
```

Avatar URLs are `https://plex.tv/users/<uuid>/avatar?c=<n>`. Whether plex.tv resizes them: not checked.

### Switch route

- `POST https://plex.tv/api/v2/home/users/{id}/switch` returns `404` JSON (`{"errors":[{"code":1002,...,"status":404}]}`). The v2 switch route does not exist.
- `POST https://plex.tv/api/home/users/{id}/switch` (v1) works and returns XML. The adapter must parse XML for the switch. The list can use JSON.
- Right PIN: `201`, `application/xml`, root `<user ...>`. The user token is in the `authenticationToken` attribute. `authToken` has the same value. The body also holds a `<authentication-token>` element, many `<subscription><feature>` rows, `<providers>` and `<services>` rows with their own tokens. The parser must read only the root attribute and ignore the rest. The body is large (about 9 KB).
- The PIN goes in the query string: `?pin=1234`.
- Switching to the signed-in admin user returned `201` with no PIN, although that user is `protected`. The PIN check applies to switching to another user. Not checked for a managed user.

```xml
<user id="11" uuid="aaaaaaaaaaaaaaaa" title="Parent" username="parent" thumb="https://plex.tv/users/aaaaaaaaaaaaaaaa/avatar?c=1"
      authenticationToken="<token>" authToken="<token>" restricted="0" home="1" guest="0" hasPassword="true" homeSize="4" secure="1">
  <subscription active="0" status="Inactive" plan=""><feature id="home"/>...</subscription>
  <providers>...</providers>
  <services>...</services>
  <authentication-token><token></authentication-token>
</user>
```

### Check 7: wrong PIN, lockout, token life

- Wrong PIN (v1): `401`, `application/xml`, body `<Response code="401" status="Invalid PIN"/>`. Map to status `wrong-pin`.
- Lockout: not measured. The lockout loop called the v2 switch route, which always answers `404`. The fifth call and the later right-PIN call got `429` JSON `{"errors":[{"code":1003,"message":"API rate limit exceeded","status":429}]}`. That is a rate limit across about 15 plex.tv calls in a short time, not proof of a PIN lockout. A `429` from the switch must show a retry message and must not count as `wrong-pin`. Rerun the lockout loop on the v1 route (the script now does) after the rate limit clears.
- User token life: not checked.

### Servers with a user token

- `GET https://plex.tv/api/v2/resources?includeHttps=1&includeRelay=1&includeIPv6=0` returns a JSON array (`200`). Each item has `name`, `provides`, `clientIdentifier`, `accessToken`, `owned`, `home`, `presence`, `httpsRequired`, `connections[]`.
- The list holds servers the account owns, servers shared by others and non-server clients (`provides` is `client,player,pubsub-player`, `accessToken` is `null`). `getServers` already keeps only items whose `provides` holds `server`.
- That call used the switched admin token. A managed user's list: not checked.

```json
[{"name":"home-server","provides":"server","clientIdentifier":"<machine id>","accessToken":"<token>","owned":true,"home":false,"presence":true,"httpsRequired":false,
  "connections":[{"protocol":"https","address":"192.168.0.10","port":32400,"uri":"https://192-168-0-10.<hash>.plex.direct:32400","local":true,"relay":false,"IPv6":false}]},
 {"name":"phone","provides":"client,player,pubsub-player","clientIdentifier":"<id>","accessToken":null,"connections":[...]}]
```

### Not done

- Checks 1 to 6 (rating limits on hubs, On Deck, Search, direct open, library lists, LAN "allowed without auth").
- The no-Home account answer.
- The lockout on the v1 route, and the user token's life.
- The README line on LAN "allowed without auth".
