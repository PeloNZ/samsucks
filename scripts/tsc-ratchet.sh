#!/usr/bin/env bash
# Error-count ratchet for the tsc strict flags that still have errors. jsconfig.json turns on every
# other strict flag. Each flag's error count must equal tsc-baseline.txt: a rise fails, and a fall
# fails until the baseline is lowered, so progress cannot slip back.
#   scripts/tsc-ratchet.sh            compare the counts with tsc-baseline.txt
#   scripts/tsc-ratchet.sh --update   write the current counts to tsc-baseline.txt
# A flag at 0 moves into jsconfig.json. When every flag is at 0, set "strict": true there.
set -uo pipefail

cd "$(dirname "$0")/.." || exit 1
BASELINE=tsc-baseline.txt
FLAGS=(noImplicitAny strictNullChecks)

count() { tsc -p jsconfig.json --pretty false "--$1" 2>&1 | grep -c 'error TS'; }

if [ "${1:-}" = --update ]; then
  : >"$BASELINE"
  for flag in "${FLAGS[@]}"; do echo "$flag $(count "$flag")" >>"$BASELINE"; done
  cat "$BASELINE"
  exit 0
fi

STATUS=0
for flag in "${FLAGS[@]}"; do
  want=$(awk -v f="$flag" '$1 == f { print $2 }' "$BASELINE")
  have=$(count "$flag")
  if [ "$have" -gt "${want:-0}" ]; then
    echo "$flag: $have errors, baseline ${want:-0}. New code added $((have - ${want:-0})) error(s)." >&2
    STATUS=1
  elif [ "$have" -lt "${want:-0}" ]; then
    echo "$flag: $have errors, baseline ${want:-0}. Run scripts/tsc-ratchet.sh --update and commit the lower count." >&2
    STATUS=1
  else
    echo "$flag: $have errors (baseline)"
  fi
done
exit "$STATUS"
