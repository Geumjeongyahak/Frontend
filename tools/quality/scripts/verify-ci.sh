#!/usr/bin/env bash
set -euo pipefail

out=.quality-results/verify
mkdir -p "$out"
codes="$out/exit-codes.tsv"
: > "$codes"
node --version > "$out/node-version.txt"
npm --version > "$out/npm-version.txt"
sha256sum package-lock.json > "$out/lock.sha256"

check() {
  local name="$1" rc=0
  shift
  echo "::group::$name"
  "$@" > "$out/$name.log" 2>&1 || rc=$?
  cat "$out/$name.log"
  printf '%s\t%s\n' "$name" "$rc" >> "$codes"
  echo "::endgroup::"
}

check scope node --test tools/quality/tests/*.test.cjs
check eslint-raw npm run lint -- . --format json --output-file "$out/eslint.json"
check lint node tools/quality/scripts/validate-lint.cjs "$(awk '$1=="eslint-raw"{print $2}' "$codes")"
check typecheck npm run typecheck
check test npm run test -- --reporter=json --outputFile="$out/vitest.json"
check coverage-v8 npm run test:coverage
check coverage-v8-validation node tools/quality/scripts/validate-coverage.cjs v8
check coverage-istanbul env QUALITY_COVERAGE_PROVIDER=istanbul npm run test:coverage
check coverage-istanbul-validation node tools/quality/scripts/validate-coverage.cjs istanbul
check build npm run build
if [[ -n "${QUALITY_COMPARE_BASE:-}" ]]; then
  check format npm run format:check
else
  printf 'format\tSKIPPED\n' >> "$codes"
fi
