## Authenticating with Plex

Contents:
  - JWT Authentication (Recommended)
    - Why JWT Authentication?
    - How JWT Authentication Works
    - JWT Authentication Benefits
    - Error Handling
    - Migration Guide
  - Traditional Token Authentication (Legacy)
    - High-level Steps
    - Detailed Steps
  - Talking to PMS

Plex supports two authentication methods:

### JWT Authentication (Recommended)

Plex now supports JSON Web Token (JWT) authentication that provides better security, shorter token lifespans, and improved protection against potential security breaches.

#### Why JWT Authentication?

The new JWT system addresses security concerns by:
- **Short-lived tokens**: Tokens expire after 7 days
- **Public-key cryptography**: Uses modern cryptographic standards (ED25519) for enhanced security
- **Better clock synchronization**: Built-in timestamp validation helps devices stay in sync

#### How JWT Authentication Works

**1. Register your public key**

The new system uses a public-key authentication model where each device uploads a public key (JWK) and then requests short-lived JWT tokens. There are two ways to get started with JWT authentication:

**Option 1: PIN Authentication Flow (Recommended for New Apps)**

This method allows you to get JWT tokens without needing any existing tokens first. It's the preferred approach for new applications.

**Step 1: Generate a PIN with JWK**

```bash
POST https://clients.plex.tv/api/v2/pins
Headers:
  X-Plex-Client-Identifier: your-device-identifier

Body:
{
  "jwk": {
    "kty": "OKP",
    "crv": "Ed25519",
    "x": "your-public-key-data",
    "kid": "your-key-id",
    "alg": "EdDSA"
  },
  "strong": true
}
```

**Step 2: User Authentication**

Construct the Auth App URL and have the user authenticate:
```
https://app.plex.tv/auth#?clientID=<clientIdentifier>&code=<pinCode>&context%5Bdevice%5D%5Bproduct%5D=My%20Cool%20Plex%20App&forwardUrl=https%3A%2F%2Fmy-cool-plex-app.com
```

For 4-digit pins, you need to use the link page: `https://plex.tv/link/?pin=<code>`

**Step 3: Exchange PIN for JWT Token**

```bash
GET https://clients.plex.tv/api/v2/pins/<pinID>?deviceJWT=<signedJWT>
```

The signed JWT must include:
- `"aud": "plex.tv"`
- `"iss": "<clientIdentifier>"`
- `"kid"` and `"alg"` in the header

You will get the Plex JWT token in the `authToken` field of the response.

**Option 2: Register your public key with existing tokens (For Existing Apps)**

If you already have a legacy token, you can use it to register your device for JWT authentication:

```bash
POST https://clients.plex.tv/api/v2/auth/jwk
Headers:
  X-Plex-Client-Identifier: your-device-identifier
  X-Plex-Token: your-existing-token

Body:
{
  "jwk": {
    "kty": "OKP",
    "crv": "Ed25519",
    "x": "your-public-key-data",
    "kid": "your-key-id",
    "use": "sig",
    "alg": "EdDSA"
  }
}
```

After registering your public key, you should follow the same steps described below to refresh your token to get your first JWT.

**2. Token Refresh Process**

Once registered, your device must refresh its token every 7 days using this three-step process:

**Step 1: Get a Nonce**

```bash
GET https://clients.plex.tv/api/v2/auth/nonce
Headers:
  X-Plex-Client-Identifier: your-device-identifier
```

This returns a unique nonce valid for 5 minutes:
```json
{
  "nonce": "7c415b56-8f48-488a-98ab-847ef4460442"
}
```

**Step 2: Create a Device JWT**

Your device creates a JWT containing:
- The nonce from step 1
- Required scope permissions (see Scope Details below)
- Audience set to `plex.tv`
- Issuer set to your `client_identifier`
- Signed with your device's private key

**Important JWT Header Requirements:**

Your JWT must include these header fields:
- `"kid"`: The key identifier from your JWK registration
- `"alg"`: Must be `"EdDSA"` for ED25519 signatures, or `"RS256"` for RSA signatures

**Scope Details:**

The scope field in your device JWT should contain comma-separated values for the user data you need included in the JWT:
- `username` - Access to the user's username
- `email` - Access to the user's email address
- `friendly_name` - Access to the user's friendly name
- `restricted` - Access to the user's restricted status
- `anonymous` - Access to the user's anonymous status
- `joinedAt` - Access to the user's account creation timestamp

**Example Device JWT Header:**

```json
{
  "kid": "your-key-id",
  "alg": "EdDSA",
  "typ": "JWT"
}
```

**Example Device JWT Payload:**

```json
{
  "nonce": "7c415b56-8f48-488a-98ab-847ef4460442",
  "scope": "username,email,friendly_name",
  "aud": "plex.tv",
  "iss": "your-client-identifier",
  "iat": 1705785603,
  "exp": 1705789203
}
```

**Step 3: Exchange for Plex Token**

```bash
POST https://clients.plex.tv/api/v2/auth/token
Headers:
  X-Plex-Client-Identifier: your-device-identifier

Body:
{
  "jwt": "your-device-signed-jwt"
}
```

This returns a new Plex.tv JWT valid for 7 days:

```json
{
  "auth_token": "eyJraWQiOiJYeVRRN21seXFtVmhJcEo0U1pDZGltdXo3ZjdEYXU1Ym9MLXU2MG5JeEdJIiwidHlwIjoiSldUIiwiYWxnIjoiRWREU0EifQ..."
}
```

**Using Your JWT Token**

Once you have a JWT token, use it exactly like the old tokens in the `X-Plex-Token` header. Note it can be used to access any Plex.tv endpoint or your Plex Media Server instance:

```bash
GET http://your-plex-server:32400/library/sections
Headers:
  X-Plex-Token: your-jwt-token
```

#### JWT Authentication Benefits

**Security Features:**

- **Token Rotation**: Automatic expiration every 7 days
- **Individual Revocation**: Each device can be individually disabled
- **Cryptographic Verification**: Uses industry-standard ED25519 signatures
- **Nonce Protection**: Prevents replay attacks

**Developer Experience:**

- **Familiar Interface**: Same `X-Plex-Token` header usage
- **Automatic Clock Sync**: Built-in timestamp validation
- **Clear Error Codes**: Specific error responses for different failure modes
- **Rate Limiting**: Built-in protection against abuse

#### Error Handling

The JWT system provides clear error responses with specific HTTP status codes:

**Common Error Responses:**

- **498 Token Expired**: Your JWT has expired and needs refresh
- **422 Signature Verification Failed**: Invalid device signature or JWT structure
- **422 Thumbprint Already Taken**: JWK already registered by another device
- **400 Bad Request**: Invalid request format or missing required fields
- **429 Too Many Requests**: Rate limit exceeded (nonce requests are rate-limited)

**Troubleshooting Tips:**

- **Missing `kid` field**: Ensure your JWT header includes the `kid` field matching your registered JWK
- **Invalid signature**: Verify your private key matches the public key you registered
- **Clock synchronization**: Ensure your device's clock is accurate (JWT includes timestamp validation)
- **Nonce expiration**: Nonces are only valid for 5 minutes - request a new one if yours has expired
- **Rate limiting**: Nonce requests are rate-limited to prevent abuse

#### Migration Guide

**For New Applications or new users:**

1. Generate an ED25519 key pair for your device
2. Use the PIN authentication flow (Option 1 above) to register your device and get JWT tokens
3. Implement the token refresh flow for ongoing authentication
4. Use the returned JWT in your `X-Plex-Token` header

**To replace legacy tokens of existing applications:**

1. Continue using your current token for now
2. Register your public key with your existing tokens (Option 2 above)
3. Generate your first JWT token using the token refresh process (Your legacy token will expire after this process)
4. Implement the token refresh flow for ongoing authentication
5. Use the returned JWT in your `X-Plex-Token` header

**Token Refresh:**

JWT tokens expire after 7 days but can be refreshed at any time, including after expiration. Use the token refresh process described above.

### Traditional Token Authentication (Legacy)

You're developing an app that needs access to a user's Plex account. To do this, you'll need to get access to the user's Access Token. This document details how to check whether an Access Token is valid, and how to obtain a new one.

#### High-level Steps

1. Choose a unique app name, like "My Cool App"
2. Check storage for your app's Client Identifier; generate and store one if none is present.
3. Check storage for the user's Access Token; if present, verify its validity and carry on.
4. If an Access Token is missing or invalid, generate a PIN, and store its `id`.
5. Construct an Auth App url and send the user's browser there to authenticate.
6. After authentication, check the PIN's `id` to obtain and store the user's Access Token.

#### Detailed Steps

1. Choose a unique app name

    The app name you choose will be visible in the user's Authorized Devices view. The name you choose should be different from any existing Plex products.

1. Generate a Client Identifier

    The Client Identifier identifies the specific instance of your app. A random string or UUID is sufficient here. There are no hard requirements for Client Identifier length or format, but once one is generated the client should store and re-use this identifier for subsequent requests.

1. Verify stored Access Token validity

    You can check whether a user's stored Access Token is valid by requesting user info from the plex.tv API and examining the HTTP status code of the response.

    ```
    $ curl -X GET https://plex.tv/api/v2/user \
      -H 'Accept: application/json' \
      -H 'X-Plex-Product: My Cool App' \
      -H 'X-Plex-Client-Identifier: <clientIdentifier>' \
      -H 'X-Plex-Token: <userToken>'
    ```

    | HTTP Status Code | |
    |-|-|
    | `200` | Access Token is valid |
    | `401` | Access Token is invalid |

    If an Access Token is invalid, it should be discarded, and new one should be obtained through the authentication process.

    If plex.tv cannot be reached, or if you receive any other status code it indicates an error state, but does not indicate an invalid Access Token.

1. Generate a PIN

    To sign a user in, the app must create a time-limited PIN. The user is then led through a process to "claim" the PIN, associating it with their account and granting the app access to the user's plex.tv account.

    ```
    $ curl -X POST https://plex.tv/api/v2/pins?strong=true \
      -H 'Accept: application/json' \
      -H 'X-Plex-Product: My Cool App' \
      -H 'X-Plex-Client-Identifier: <clientIdentifier>'
    ```

    Note: the `strong=true` header provides a longer length pin which will have a longer lifetime.  This is useful in cases where the user is not expected to type in the pin themselves.  If not specified, a shorter pin is created but will have a much shorter lifetime.

    The response will be a JSON payload; the two important properties are `id` and `code`. Store the `id` locally, and use the `code` to construct the Auth App url.

    ```
    {
      "id": 564964751,
      "code": "8lzjqnq8lye02n52jq3fqxf8e",
      …
    }
    ```

1. Checking the PIN

    There are two primary ways apps interact with the Auth App and the PIN-claiming process; **Forwarding** and **Polling**.

    **Forwarding** is used by web-based apps. A user visits your app in their web browser, leaves your app to authenticate with Plex, and returns to your app via a `forwardUrl` your app provides.

    **Polling** is used by native apps running outside of a web browser. A user indicates their intention to sign-in from within your app, and your app opens a web browser pointing to the Auth App where the user completes sign-in. Your app will periodically poll on the generated PIN until it is claimed, or it expires.

1. Construct the Auth App url

    The user will authenticate with the plex.tv Auth App through their web browser.

    If you're using the **Forwarding** flow, the user will be returned to your app after authenticating where you'll be able to check the created PIN to determine the user's Access Token. The `forwardUrl` to which the user will be returned can carry the PIN `id` which needs to be checked on their return to the app.

    Auth App urls are encoded as parameters to the url fragment. Practically, this means that your Auth App url will be prefixed with `https://app.plex.tv/auth#?`; the `#?` at the end indicates the beginning of the url fragment, and that the content of the fragment afterwards is encoded as url parameter key-values pairs.

    Append these parameters to construct the final URL.

    | Parameter                        |                                                                 |
    |----------------------------------|-----------------------------------------------------------------|
    | `clientID`                         | Your client identifier                                          |
    | `code`                             | The `code` from the generated PIN                               |
    | `forwardUrl`                       | The url to which the user will be returned after authenticating. |
    | `context%5Bdevice%5D%5Bproduct%5D` | The name of your App; ex "My Cool App"                     |

    *Example*

    ```
    https://app.plex.tv/auth#?clientID=<clientIdentifier>&code=<pinCode>&context%5Bdevice%5D%5Bproduct%5D=My%20Cool%20Plex%20App&forwardUrl=https%3A%2F%2Fmy-cool-plex-app.com
    ```

    You can use the [`qs`](https://www.npmjs.com/package/qs) module to encode all necessary parameters, including the nested `context` parameter.

    ```js
    const authAppUrl =
      'https://app.plex.tv/auth#?' +
      require('qs').stringify({
        clientID: '<clientIdentifier>',
        code: '<pinCode>',
        forwardUrl: 'https://my-cool-plex-app.com',
        context: {
          device: {
            product: 'My Cool App',
          },
        },
      });
    ```

1. Send user's browser to constructed Auth App url

    Once the Auth App URL has been constructed, send the user's browser there to authenticate.

1. Check PIN

    If you're using the **Polling** flow, your app should periodically (once per second) check the PIN `id` to determine when the user has signed-in.

    If you're using the **Forwarding** flow, check the stored PIN `id` from the PIN creation step. If the PIN has been claimed, the `authToken` field in the response will contain the user's Access Token you need to make API calls on behalf of the user. If authentication failed, the `authToken` field will remain `null`.

    ```
    $ curl -X GET 'https://plex.tv/api/v2/pins/<pinID>' \
      -H 'Accept: application/json' \
      -H 'X-Plex-Client-Identifier: <clientIdentifier>'
    ```
### Talking to PMS

Once you have a token to talk to plex.tv, you will need to obtain a different set of tokens used to talk to PMS instances.

```
$ curl https://clients.plex.tv/api/v2/resources?includeHttps=1&includeRelay=1&includeIPv6=1 \
  -H 'Accept: application/json' \
  -H 'X-Plex-Product: My Cool App' \
  -H 'X-Plex-Client-Identifier: <clientIdentifier>' \
  -H 'X-Plex-Token: <userToken>'
```

The response will be a JSON document which will contain available PMS instances, the `accessToken` used in communication with this PMS, and the list of connection URLs where the PMS may be contacted.  Connections labeled as `local` should be preferred over those that are not, and `relay` should only be used as a last resort as bandwidth on relay connections is limited.
