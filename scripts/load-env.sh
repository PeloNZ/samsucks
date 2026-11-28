#!/usr/bin/env bash
# Sourced by build.sh, package.sh and deploy.sh. It defines load_env and print_targets.
# load_env <file> exports the variables in the env file. A variable the caller already set
# (even to an empty value) keeps the caller's value; the file fills only unset variables.
load_env() {
  local file="$1" name
  local -a kept=()
  while IFS= read -r name; do
    [ -n "${!name+x}" ] && kept+=("$name=${!name}")
  done < <(sed -n 's/^[[:space:]]*\(export[[:space:]][[:space:]]*\)\{0,1\}\([A-Za-z_][A-Za-z0-9_]*\)=.*/\2/p' "$file")
  set -a
  # shellcheck source=/dev/null
  source "$file"
  set +a
  # ${kept[@]+...} keeps an empty array safe under set -u on bash 3.2.
  local pair
  for pair in ${kept[@]+"${kept[@]}"}; do export "${pair?}"; done
}

# print_targets [dev] prints the addresses this run uses, one per line. It prints no token.
# With "dev" it adds the dev host, the Plex server and this machine.
print_targets() {
  printf 'TV:          %s:%s\n' "${TV_IP:-(not set)}" "${TV_SDB_PORT:-26101}"
  [ "${1:-}" = dev ] || return 0
  printf 'Dev host:    %s\n' "${DEV_HOST:-(not set)}"
  printf 'Plex server: %s\n' "${PLEX_SERVER_URL:-(not set)}"
  printf 'This host:   %s\n' "${HOST_IP:-(not set)}"
}
