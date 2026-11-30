#!/usr/bin/env bash
#
# Pick a user on the TV's "Who is watching?" screen and type that user's PIN.
#
#   ./scripts/tv-login.sh [--dev] [position]
#
# --dev     The app is a dev build. Send the keys through tools/devserver.mjs
#           (localhost:8790) and skip the TV websocket.
#           Without --dev, send real remote keys over the TV websocket
#           (tools/remote.mjs, which reads .env).
# position  How many users to the right of the first tile the user is.
#           Overrides TV_USER_POSITION from .env (default 0).
# TV_PIN    The 4-digit PIN, from .env. When unset the script asks for it without echo.
#           The script never writes the PIN to a file.

set -euo pipefail

root=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
# shellcheck source=scripts/load-env.sh
source "$root/scripts/load-env.sh"
[ ! -f "$root/.env" ] || load_env "$root/.env"

dev=0
position=${TV_USER_POSITION:-0}
for arg in "$@"; do
  case "$arg" in
    --dev) dev=1 ;;
    *) position=$arg ;;
  esac
done

if ! [[ "$position" =~ ^[0-9]+$ ]]; then
  echo "position must be a whole number, got: $position" >&2
  exit 1
fi

if [[ -z "${TV_PIN:-}" ]]; then
  read -rsp "PIN: " TV_PIN
  echo
fi

if ! [[ "$TV_PIN" =~ ^[0-9]{4}$ ]]; then
  echo "The PIN must be 4 digits." >&2
  exit 1
fi

if ((dev)); then
  # Dev builds take app actions (right, enter, digit1) from the devserver queue.
  send() {
    curl -fsS -m 10 "localhost:8790/send?keys=$1&gap=250" >/dev/null ||
      {
        echo "Can't reach the devserver on localhost:8790." >&2
        exit 1
      }
  }
  join() {
    local IFS=,
    echo "$*"
  }
  keys=()
  for ((i = 0; i < position; i++)); do
    keys+=(right)
  done
  keys+=(enter)
  send "$(join "${keys[@]}")"
  sleep 1
  digits=()
  for ((i = 0; i < ${#TV_PIN}; i++)); do
    digits+=("digit${TV_PIN:i:1}")
  done
  send "$(join "${digits[@]}")"
  exit 0
fi

steps=()
if ((position > 0)); then
  steps+=("KEY_RIGHT:${position}")
fi
steps+=(KEY_ENTER wait:800)
for ((i = 0; i < ${#TV_PIN}; i++)); do
  steps+=("KEY_${TV_PIN:i:1}")
done

node "$root/tools/remote.mjs" "${steps[@]}"
