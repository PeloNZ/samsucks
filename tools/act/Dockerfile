# Runner image for running the GitHub workflows locally with nektos/act.
# act's default image has no uid 1001 user. A GitHub runner has one (runner, uid 1001), and the
# workflows pass the job's /etc/passwd into the install container, so the user must exist.
FROM catthehacker/ubuntu:act-latest
RUN groupadd -g 1001 runner && useradd -m -u 1001 -g 1001 -s /bin/bash runner

# A GitHub-hosted runner has gh. This image has none, and a local run must not publish a Release.
# The stub prints its arguments and fails when a .wgt argument is not a non-empty file.
RUN printf '%s\n' \
  '#!/bin/sh' \
  'echo "gh stub (act): $*"' \
  'for a in "$@"; do' \
  '  case "$a" in *.wgt) [ -s "$a" ] || { echo "asset missing or empty: $a"; exit 1; } ;; esac' \
  'done' > /usr/local/bin/gh && chmod +x /usr/local/bin/gh
