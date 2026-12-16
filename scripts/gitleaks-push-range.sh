#!/usr/bin/env bash
set -euo pipefail
before="${1:-}"
after="${2:-}"
[[ "$before" =~ ^[0-9a-f]{40}$ && "$after" =~ ^[0-9a-f]{40}$ ]]
[[ "$after" != 0000000000000000000000000000000000000000 ]]
[[ "$(git rev-parse HEAD)" == "$after" ]]
# Missing/zero old refs (new branches or rewritten history) must never reduce
# scanning to the last commit. Scan all history reachable from the new head.
if [[ "$before" == 0000000000000000000000000000000000000000 ]] || ! git cat-file -e "$before^{commit}" 2>/dev/null; then
  printf '%s\n' "$after"
else
  printf '%s..%s\n' "$before" "$after"
fi
