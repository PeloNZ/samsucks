# plex.tv endpoints outside the PMS spec

The official PMS spec covers only the sign-in prose for plex.tv. This file holds the rest.

Source of each fact:
- **official**: `guide/authenticating-with-plex.md`.
- **client code**: observed in a working client (checked 2026-11-23). Plex does not document it. It can change without notice. Verify with `scripts/call.mjs` before you rely on it.

Send the identity headers (`SKILL.md`) on every plex.tv request. Send `Accept: application/json`, except where a line says the answer is XML.

## Tokens

| Token | Comes from | Use it for |
| --- | --- | --- |
| Account token | PIN sign-in (`authToken`) | plex.tv calls: list Home users, switch user. |
| Home user token | The switch call | plex.tv calls as that user, and `resources`. |
| Server access token | `accessToken` on a `resources` entry | Every call to that PMS. |

A plex.tv call returns 401 when the token is revoked or invalid. Discard the token and sign in again. (official, client code)

## PIN sign-in (official; legacy flow)

1. `POST https://plex.tv/api/v2/pins` with `strong=true` (long code, for `app.plex.tv/auth`) or `strong=false` (4-character code, for `plex.tv/link`). The answer has `id`, `code`, `expiresIn` (seconds; client code assumes 900 when absent).
2. Show the code, or send the user to the auth URL: `https://app.plex.tv/auth#?clientID=<id>&code=<code>&context[device][product]=<name>`. Encode the nested `context` key. Data sits in the URL fragment, after `#?`.
3. Poll `GET https://plex.tv/api/v2/pins/<id>`. `authToken` is null until the user claims the PIN. Stop at `expiresIn`.
4. Check a stored token: `GET https://plex.tv/api/v2/user`. 200 is valid, 401 is invalid. Other statuses do not prove the token is bad.

The official JWT flow (recommended) uses `https://clients.plex.tv/api/v2/pins`, `.../auth/jwk`, `.../auth/nonce` and `.../auth/token`. Read `guide/authenticating-with-plex.md`.

## Plex Home users (client code)

- List: `GET https://plex.tv/api/v2/home/users` with the account token. The answer is `{ "users": [ ... ] }`. Each user has `id`, `title`, `thumb`, `restricted`, `protected`, and a `pin` hash. Never store or log the `pin` hash.
- `protected: true` means the user needs a PIN to switch.
- Switch: `POST https://plex.tv/api/home/users/<id>/switch` with the account token. Send the PIN as query parameter `pin` when the user is protected.
  - Use the v1 path (`/api/home/...`). The v2 path (`/api/v2/home/users/<id>/switch`) answers 404.
  - The answer is **XML**. The user token is the `authenticationToken` attribute of the root element.
  - A wrong PIN answers 401. A revoked account token also answers 401. When the request sent a PIN, treat 401 as a wrong PIN.
- An account without Plex Home has no Home users. Use the account token as the user token.

## Servers (`resources`)

- `GET https://plex.tv/api/v2/resources?includeHttps=1&includeRelay=1&includeIPv6=0` with the user token. The official docs show the same path on `clients.plex.tv`.
- The answer is an array. Keep entries whose `provides` contains `server`.
- Fields used from an entry: `name`, `clientIdentifier` (the machine ID, stable per server), `accessToken`, `httpsRequired`, `connections[]`.
- A connection has `uri`, `address`, `port`, `local`, `relay`.

### Choose a connection (client code)

Try each tier in order. Inside a tier, probe all URLs at once and take the first that answers. Use a short timeout (4 s).

1. Local, plain HTTP: `http://<address>:<port>`. Skip when `httpsRequired` is true. This is the fastest path on a slow CPU: no TLS.
2. Local, `uri` (a `*.plex.direct` HTTPS name).
3. Remote `uri`.
4. Relay `uri`. Last resort.

Probe with `GET <uri>/identity`. The spec marks it as needing no token. The client above still sends the server access token. A tier that fails is not an error: go to the next tier.

When a PMS call fails with a network error after a connection worked, fetch `resources` again. The server address may have changed.
