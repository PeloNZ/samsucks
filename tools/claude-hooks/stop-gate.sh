#!/usr/bin/env bash
# Claude Code Stop hook. Runs scripts/check.sh --files on every changed or new file before Claude
# ends its turn. Exit 2 keeps Claude working and shows it the findings. Returns at once when
# nothing changed. A second stop in the same turn (stop_hook_active) always passes, so a failure
# that Claude cannot fix does not loop.
set -uo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT" || exit 0
[ "$(jq -r '.stop_hook_active // false')" = true ] && exit 0
docker info >/dev/null 2>&1 || exit 0

# -z keeps names with spaces whole; the status code is 3 characters, so cut it off.
mapfile -d '' FILES < <(git status --porcelain -z --untracked-files=all | while IFS= read -r -d '' entry; do
  case "${entry:0:2}" in
    R* | C*) read -r -d '' _old ;;
    *D*) continue ;;
  esac
  printf '%s\0' "${entry:3}"
done)
[ "${#FILES[@]}" -gt 0 ] || exit 0

if ! OUT=$(timeout 30 "$ROOT/scripts/lint-run.sh" ./scripts/check.sh --files "${FILES[@]}" 2>&1); then
  printf 'check.sh --files failed on the changed files:\n%s\n' "$OUT" >&2
  exit 2
fi
