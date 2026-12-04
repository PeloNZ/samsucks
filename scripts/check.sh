#!/usr/bin/env bash
# Static checks and unit tests. Run in the dev container: ./scripts/dev.sh ./scripts/check.sh
#   --fix            apply safe lint fixes and formatting instead of reporting them
#   --files F...     quick check of the named files only (lint, format, shell and workflow checks;
#                    no tsc, build or unit tests). The git pre-commit hook uses this.
set -uo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT" || exit 1
FIX=0
[ "${1:-}" = --fix ] && FIX=1
STATUS=0
step() { printf '\n\033[1m%s\033[0m\n' "$*"; }
check() { "$@" || STATUS=1; }

# pnpm keeps a copy of the lockfile it installed from; a difference means the packages are stale.
ensure_node_modules() {
  cmp -s pnpm-lock.yaml node_modules/.pnpm/lock.yaml && return 0
  pnpm install --frozen-lockfile --store-dir "$HOME/.pnpm-store"
}

# Quick check of the files given. Skips deleted files and files no tool reads.
quick_check() {
  local f
  local all=() js=() sh=() wf=()
  for f in "$@"; do
    [ -f "$f" ] || continue
    all+=("$f")
    case "$f" in
      app/js/vendor/*) ;;
      app/js/*.js) js+=("$f") ;;
      *.sh) sh+=("$f") ;;
      .github/workflows/*.yml) wf+=("$f") ;;
    esac
  done
  [ "${#all[@]}" -gt 0 ] || return 0
  step "Biome: ${#all[@]} file(s)"
  check biome ci --diagnostic-level=error --no-errors-on-unmatched "${all[@]}"
  if [ "${#js[@]}" -gt 0 ]; then
    step "ESLint: ${#js[@]} file(s)"
    check ensure_node_modules
    check node_modules/.bin/eslint "${js[@]}"
  fi
  if [ "${#sh[@]}" -gt 0 ]; then
    step "shellcheck and shfmt: ${#sh[@]} file(s)"
    check shellcheck -S style "${sh[@]}"
    check shfmt -i 2 -ci -d "${sh[@]}"
  fi
  step "typos and gitleaks: ${#all[@]} file(s)"
  check typos --force-exclude "${all[@]}"
  for f in "${all[@]}"; do check gitleaks dir --no-banner --redact "$f"; done
  if [ "${#wf[@]}" -gt 0 ]; then
    step "actionlint and zizmor: ${#wf[@]} file(s)"
    check actionlint "${wf[@]}"
    check zizmor --offline --no-progress "${wf[@]}"
  fi
}

if [ "${1:-}" = --files ]; then
  shift
  quick_check "$@"
  [ "$STATUS" = 0 ] && printf '\nQuick check passed. The full check (tsc, build, tests) runs before a push.\n' || printf '\nQuick check failed.\n'
  exit "$STATUS"
fi

SHELL_FILES=(scripts/*.sh tools/*.sh)

step "Biome: JS, CSS, JSON lint and format"
if [ "$FIX" = 1 ]; then check biome check --write .; else check biome ci --diagnostic-level=error .; fi

step "esbuild: app/js lowers to Chromium 56 (Tizen 4.0)"
check esbuild app/js/main.js --bundle --format=iife --target=chrome56 --log-level=warning --outfile=/dev/null \
  --define:__DEV__=false --define:__DEV_HOST__='""' --define:__DEV_PLEX_URL__='""' --define:__VERSION__='"0"'

step "tsc: JSDoc types in app/js (non-strict, zero errors)"
check tsc -p jsconfig.json --pretty false

step "tsc ratchet: strict flags that still have errors cannot get worse"
check ./scripts/tsc-ratchet.sh

step "pnpm: dev dependencies match pnpm-lock.yaml"
check ensure_node_modules

step "ESLint: Chromium 56 built-ins and web APIs in app/js"
check node_modules/.bin/eslint app/js

step "knip: unused files, exports and dependencies"
check node_modules/.bin/knip

step "jscpd: copy-pasted code in app/js"
check node_modules/.bin/jscpd

step "markdownlint: broken links and bare code fences"
check node_modules/.bin/markdownlint-cli2

step "Build output: release bundle has no dev code, dev bundle has it"
build_output_check() {
  local tmp rc=0 version
  tmp=$(mktemp -d)
  version=$(sed -n 's/.*widget.* version="\([^"]*\)".*/\1/p' app/config.xml)
  ./scripts/build.sh --out "$tmp/release" >/dev/null || rc=1
  DEV_HOST=localhost:8790 DEV_SKIP_LOGIN='' PLEX_SERVER_URL='' ./scripts/build.sh --dev --out "$tmp/dev" >/dev/null || rc=1
  [ "$rc" = 0 ] || {
    rm -rf "$tmp"
    return 1
  }
  grep -q startDevRemote "$tmp/release/js/main.js" && {
    echo "release bundle contains startDevRemote"
    rc=1
  }
  grep -qF -e '/cmd"' -e '/log"' "$tmp/release/js/main.js" && {
    echo "release bundle contains a devserver path (/cmd or /log)"
    rc=1
  }
  grep -qF "$version" "$tmp/release/js/main.js" || {
    echo "release bundle lacks version $version"
    rc=1
  }
  [ -z "$(find "$tmp/release" -name '*.d.ts')" ] || {
    echo "release build contains .d.ts files"
    rc=1
  }
  grep -q startDevRemote "$tmp/dev/js/main.js" || {
    echo "dev bundle lacks startDevRemote"
    rc=1
  }
  rm -rf "$tmp"
  return "$rc"
}
check build_output_check

step "shellcheck (all severities)"
check shellcheck -S style "${SHELL_FILES[@]}"

step "shfmt: shell format"
if [ "$FIX" = 1 ]; then check shfmt -i 2 -ci -w "${SHELL_FILES[@]}"; else check shfmt -i 2 -ci -d "${SHELL_FILES[@]}"; fi

step "actionlint: workflow syntax, expressions and embedded shell"
check actionlint

step "zizmor: workflow security (offline)"
check zizmor --offline --no-progress .github/workflows

step "typos: spelling"
check typos

step "gitleaks: secrets in the git history"
# The repo is a bind mount owned by another user, so git needs it marked safe.
check env GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=safe.directory GIT_CONFIG_VALUE_0="$ROOT" gitleaks git --no-banner --redact

step "Unit tests: node --test"
check node --import ./test/setup.mjs --test --test-reporter=dot 'test/**/*.test.mjs'

[ "$STATUS" = 0 ] && printf '\nAll checks passed.\n' || printf '\nSome checks failed.\n'
exit "$STATUS"
