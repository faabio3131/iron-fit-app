#!/usr/bin/env bash
set -euo pipefail
script="$(pwd)/scripts/gitleaks-push-range.sh"
dir="$(mktemp -d)"
trap 'rm -rf -- "$dir"' EXIT
cd "$dir"
git init -q
git -c user.name=test -c user.email=test@example.invalid commit --allow-empty -qm base
base="$(git rev-parse HEAD)"
git -c user.name=test -c user.email=test@example.invalid commit --allow-empty -qm first
git -c user.name=test -c user.email=test@example.invalid commit --allow-empty -qm second
head="$(git rev-parse HEAD)"
range="$(bash "$script" "$base" "$head")"
[[ "$range" == "$base..$head" ]]
[[ "$(git rev-list --count "$range")" == 2 ]]
for old in 0000000000000000000000000000000000000000 1111111111111111111111111111111111111111; do
  [[ "$(bash "$script" "$old" "$head")" == "$head" ]]
done
if bash "$script" 'HEAD; invalid' "$head"; then exit 1; fi
if bash "$script" "$base" "$base"; then exit 1; fi
echo GITLEAKS_PUSH_RANGE_PASS
