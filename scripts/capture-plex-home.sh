#!/usr/bin/env bash
# Captures plex.tv Home user routes for ticket 01 (checks 0 and 7).
# Prints status, content type and body. Every token is replaced with <redacted>.
#
#   PLEX_ACCOUNT_TOKEN=...  token of the full Home member (the app's ss.token)
#   HOME_USER_ID=...        id of a PROTECTED Home user (from the list output)
#   HOME_USER_PIN=...       the right PIN of that user
#
# Run once without HOME_USER_ID to list users, then again with the three variables.
set -uo pipefail

: "${PLEX_ACCOUNT_TOKEN:?set PLEX_ACCOUNT_TOKEN}"
CID="samsucks-capture-$(date +%s)"
H=(-H "X-Plex-Client-Identifier: $CID" -H "X-Plex-Product: SamSUCKS" -H "Accept: application/json")

redact() {
  sed -E \
    -e "s/${PLEX_ACCOUNT_TOKEN}/<redacted>/g" \
    -e 's/(authenticationToken|authToken|accessToken|auth_token|token)="[^"]*"/\1="<redacted>"/g' \
    -e 's/"(authenticationToken|authToken|accessToken|auth_token|token)" *: *"[^"]*"/"\1":"<redacted>"/g' \
    -e 's/(X-Plex-Token=)[A-Za-z0-9_-]+/\1<redacted>/g' \
    -e 's#<authentication-token>[^<]*</authentication-token>#<authentication-token><redacted></authentication-token>#g' \
    -e 's/(pin|secret)="[^"]*"/\1="<redacted>"/g' \
    -e 's/"(pin|secret)" *: *"[^"]*"/"\1":"<redacted>"/g'
}

# call <label> <method> <url> [token]
call() {
  local label=$1 method=$2 url=$3 token=${4:-$PLEX_ACCOUNT_TOKEN}
  echo
  echo "=== $label"
  echo "$method $url"
  local out
  out=$(curl -sS -m 20 -X "$method" "${H[@]}" -H "X-Plex-Token: $token" \
    -w '\n--status %{http_code} --content-type %{content_type}\n' "$url" 2>&1)
  printf '%s\n' "$out" | redact
  LAST="$out"
}

# Pull a user token out of the last response, never print it.
extract_token() {
  printf '%s' "$LAST" | sed -nE \
    -e 's/.*"authToken" *: *"([^"]+)".*/\1/p' \
    -e 's/.*authenticationToken="([^"]+)".*/\1/p' | head -n 1
}

echo "# Check 0: Home users routes"
call "v2 home users" GET "https://plex.tv/api/v2/home/users"
call "v1 home users" GET "https://plex.tv/api/home/users"

if [ -z "${HOME_USER_ID:-}" ]; then
  echo
  echo "Pick a PROTECTED user id from the list above, then rerun with HOME_USER_ID and HOME_USER_PIN."
  exit 0
fi
: "${HOME_USER_PIN:?set HOME_USER_PIN}"

BASE_V2="https://plex.tv/api/v2/home/users/$HOME_USER_ID/switch"
BASE_V1="https://plex.tv/api/home/users/$HOME_USER_ID/switch"

echo
echo "# Check 7: switch responses"
call "v2 switch, no PIN" POST "$BASE_V2"
call "v1 switch, no PIN" POST "$BASE_V1"
call "v2 switch, wrong PIN (0000)" POST "$BASE_V2?pin=0000"
call "v1 switch, wrong PIN (0000)" POST "$BASE_V1?pin=0000"
call "v2 switch, right PIN" POST "$BASE_V2?pin=$HOME_USER_PIN"
USER_TOKEN=$(extract_token)
call "v1 switch, right PIN" POST "$BASE_V1?pin=$HOME_USER_PIN"
[ -n "$USER_TOKEN" ] || USER_TOKEN=$(extract_token)

if [ -n "$USER_TOKEN" ]; then
  echo
  echo "# Resources with the user token (server list shape)"
  call "v2 resources as user" GET \
    "https://plex.tv/api/v2/resources?includeHttps=1&includeRelay=1&includeIPv6=0" "$USER_TOKEN"
else
  echo
  echo "No user token found in the switch responses. Check the bodies above."
fi

echo
read -r -p "Test lockout with 5 more wrong PINs, then the right one? This may lock the user for a while. [y/N] " ans
if [ "$ans" = "y" ]; then
  for i in 1 2 3 4 5; do
    call "wrong PIN attempt $i" POST "$BASE_V1?pin=9999"
  done
  call "right PIN after wrong attempts" POST "$BASE_V1?pin=$HOME_USER_PIN"
fi
