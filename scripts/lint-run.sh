#!/usr/bin/env bash
# Run a command in the dev container without compose: a plain `docker run`, about 1 s to start.
# The git hooks (lefthook.yml) call this. It shares the node_modules volume with compose.yaml.
#   scripts/lint-run.sh ./scripts/check.sh --files app/js/nav.js
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
docker image inspect samsucks-dev >/dev/null 2>&1 || {
  echo "The samsucks-dev image is missing. Run ./scripts/dev.sh true once to build it." >&2
  exit 1
}
exec docker run --rm --platform linux/amd64 --user dev \
  -v "$ROOT":/work -v samsucks-node-modules:/work/node_modules -w /work \
  samsucks-dev "$@"
