#!/usr/bin/env bash
# Claude Code PostToolUse hook for Edit, Write and MultiEdit. Checks the one file Claude just changed
# with scripts/check.sh --files in the dev container. Exit 2 sends the findings to Claude.
# Skips without error when the file is not in this repo or Docker is not running.
set -uo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
FILE=$(jq -r '.tool_input.file_path // empty')
[ -n "$FILE" ] || exit 0
case "$FILE" in "$ROOT"/*) REL="${FILE#"$ROOT"/}" ;; *) exit 0 ;; esac
[ -f "$ROOT/$REL" ] || exit 0
docker info >/dev/null 2>&1 || exit 0

if ! OUT=$("$ROOT/scripts/lint-run.sh" ./scripts/check.sh --files "$REL" 2>&1); then
  printf 'check.sh --files %s failed:\n%s\n' "$REL" "$OUT" >&2
  exit 2
fi
