#!/usr/bin/env bash
# Build the dev bundle in the dev container, serve build/app on the host, open the browser.
#   ./scripts/web.sh          # http://127.0.0.1:8080/
#   PORT=9000 ./scripts/web.sh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PORT="${PORT:-8080}"
URL="http://127.0.0.1:$PORT/"

"$ROOT/scripts/dev.sh" ./scripts/build.sh --dev

echo "Serving build/app at $URL (Ctrl-C to stop)"
(
  sleep 1
  open "$URL" 2>/dev/null || xdg-open "$URL" 2>/dev/null || true
) &
exec python3 -m http.server "$PORT" --bind 127.0.0.1 --directory "$ROOT/build/app"
