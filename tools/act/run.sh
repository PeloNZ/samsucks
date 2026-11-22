#!/usr/bin/env bash
# Run one GitHub workflow locally with nektos/act. See docs/running-actions-locally.md.
# Usage: tools/act/run.sh <workflow-file> <event> [act options]
#   tools/act/run.sh check.yml pull_request
#   tools/act/run.sh release.yml push -e event.json -s GITHUB_TOKEN=dummy
#
# The workflows mount /etc/passwd into the install container so the runner uid has a name. Under
# act that path is the Docker host's file, which has no uid 1001. This script runs a temporary
# copy of the workflow that mounts a passwd file with the runner user instead. Nothing else changes.
set -euo pipefail

[ $# -ge 2 ] || {
  echo "usage: $0 <workflow-file> <event> [act options]" >&2
  exit 2
}
workflow=$1
event=$2
shift 2

cd "$(dirname "$0")/../.."

printf 'root:x:0:0:root:/root:/bin/bash\nrunner:x:1001:1001::/home/dev:/bin/bash\n' >/tmp/act-passwd

copy_dir=$(mktemp -d)
trap 'rm -rf "$copy_dir"' EXIT
sed 's|/etc/passwd:/etc/passwd:ro|/tmp/act-passwd:/etc/passwd:ro|' \
  ".github/workflows/$workflow" >"$copy_dir/$workflow"

# Offline mode uses the actions act already cloned. With a dummy GITHUB_TOKEN, act cannot clone,
# so set ACT_ONLINE=1 (and no dummy token) for the first run that fetches the actions.
offline=(--action-offline-mode)
[ -z "${ACT_ONLINE:-}" ] || offline=()

act "$event" -W "$copy_dir/$workflow" ${offline[@]+"${offline[@]}"} "$@"
