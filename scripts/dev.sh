#!/usr/bin/env bash
# Run a command in the Ubuntu amd64 dev container (default: a shell). See compose.yaml.
#   ./scripts/dev.sh ./scripts/setup.sh
#   ./scripts/dev.sh ./scripts/deploy.sh --dev
#   ./scripts/dev.sh ./scripts/check.sh
# The first run also starts the devserver service on port 8790.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"

# The container sees only its own network, so pass this computer's LAN IP.
# The Claude Code sandbox blocks route and ipconfig, so fall back to ifconfig on en0 or en1.
case "$(uname -s)" in
  Darwin)
    HOST_IP=$(ipconfig getifaddr "$(route -n get default 2>/dev/null | awk '/interface:/ { print $2 }')" 2>/dev/null || true)
    [ -n "$HOST_IP" ] || HOST_IP=$(for i in en0 en1; do ifconfig "$i" 2>/dev/null | awk '/inet / { print $2; exit }'; done | head -1)
    ;;
  *) HOST_IP=$(ip -4 route get 1.1.1.1 | sed -n 's/.* src \([0-9.]*\).*/\1/p') ;;
esac
export HOST_IP

# compose.yaml reads only HOST_IP. --env-file /dev/null stops compose reading the repo's env
# file on the host; the scripts read it inside the container.
COMPOSE=(docker compose -f "$ROOT/compose.yaml" --env-file /dev/null)
# Rebuild only when the Dockerfile changes: the image carries the Dockerfile hash as a label.
# A build checks the registry, which fails TLS checks in the Claude Code sandbox.
# The Dockerfile copies nothing, so build it from stdin with no context. A context build
# reads every repo file, and the Claude Code sandbox blocks the env file.
HASH=$(shasum "$ROOT/Dockerfile" | cut -c1-12)
if [ "$(docker image inspect -f '{{index .Config.Labels "dockerfile"}}' samsucks-dev 2>/dev/null)" != "$HASH" ]; then
  docker build -q --platform linux/amd64 --label "dockerfile=$HASH" -t samsucks-dev - <"$ROOT/Dockerfile" >/dev/null
fi
TTY=()
[ -t 0 ] || TTY=(-T)
# ${TTY[@]+...}: macOS bash 3.2 treats an empty array as unset under set -u.
exec "${COMPOSE[@]}" run --rm ${TTY[@]+"${TTY[@]}"} dev "$@"
