#!/bin/zsh
# Concatenate the engine + arch + problems + solutions + driver into one
# bundle and run it under JavaScriptCore (JXA). No Node required.
set -e
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="${TMPDIR:-/tmp}/asm-test-bundle.js"

# order: core, runner, all arches, problems, all solutions, driver
FILES=(
  "$ROOT/src/core.js"
  "$ROOT/src/runner.js"
)
for f in "$ROOT"/src/arch/*.js; do FILES+=("$f"); done
FILES+=("$ROOT/src/problems.js")
for f in "$ROOT"/src/solutions/*.js; do FILES+=("$f"); done
FILES+=("$ROOT/test/driver.js")

cat "${FILES[@]}" > "$OUT"
osascript -l JavaScript "$OUT"
echo ""
# exit non-zero if any failures (for CI-style use)
osascript -l JavaScript "$OUT" | grep -q "^ALL PASS"
