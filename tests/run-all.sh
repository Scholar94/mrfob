#!/usr/bin/env bash
# Runs every offline test suite and prints a summary. Usage: bash tests/run-all.sh
# Needs: node, python3 + playwright (+ chromium), opencv-python, numpy. See docs/TESTING-REPORT.md.
cd "$(dirname "$0")/.."
total=0; failed=0; summary=""
run() {  # name, command...
  local name="$1"; shift
  local out; out="$("$@" 2>&1)"; local code=$?
  local line; line="$(echo "$out" | grep -E '[0-9]+/[0-9]+ (passed|screen)|Rules lint passed|Platform source checks passed' | tail -1)"
  local n; n="$(echo "$line" | grep -oE '^[^0-9]*[0-9]+/[0-9]+' | grep -oE '[0-9]+/[0-9]+' | head -1)"
  summary+="$(printf '%-34s %-28s %s\n' "$name" "${line:-no summary}" "$([ $code -eq 0 ] && echo OK || echo FAILED)")"$'\n'
  [ $code -ne 0 ] && { failed=$((failed+1)); echo "$out" | grep -E '^FAIL|Error|Traceback' | head -8; }
  local p="${n%%/*}"; total=$((total + ${p:-0}))
}
for f in tests/unit/*.test.mjs; do run "unit: $(basename "$f" .test.mjs)" node "$f"; done
for f in tests/browser/test_*.py; do run "browser: $(basename "$f" .py | sed 's/^test_//')" python3 "$f"; done
run "responsive + accessibility audit" python3 tests/browser/audit_responsive.py
run "rules structural lint" node scripts/lint-rules.mjs
run "platform source verifier" node scripts/verify-platform.mjs
echo; printf '%s' "$summary"; echo; echo "Checks passed (counted suites): $total   Suites failed: $failed"
exit $failed
