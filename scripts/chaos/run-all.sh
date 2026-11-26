#!/usr/bin/env bash
set -uo pipefail
cd "$(dirname "$0")"
source ./lib.sh

SCENARIOS=(
  duplicate-ingest
  receiver-down
  receiver-hangs
  retry-after
  worker-kill9
  redis-flush
  postgres-restart
  private-ip-endpoint
)

OUT=../../docs/chaos-results.md
{
  echo "# Chaos results"
  echo
  echo "Generated $(date -u +%FT%TZ)."
  echo
  echo "| Scenario | Result |"
  echo "|---|---|"
} > "$OUT"

failed=0
for s in "${SCENARIOS[@]}"; do
  if bash "./$s.sh" >"/tmp/chaos-$s.log" 2>&1; then
    echo "| $s | pass |" >> "$OUT"
  else
    echo "| $s | FAIL (see /tmp/chaos-$s.log) |" >> "$OUT"
    failed=1
  fi
done

cat "$OUT"
exit "$failed"