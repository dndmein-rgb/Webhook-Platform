#!/usr/bin/env bash
set -euo pipefail

: "${API_KEY:?set API_KEY to a whk_live_ key with events:write}"
: "${PROJECT:?set PROJECT to the project id}"
N=${N:-4}
RATE=${RATE:-200}
DURATION=${DURATION:-60s}
OUT=docs/load-results.md
mkdir -p docs /tmp/whk-load

psql_count() {
  docker compose exec -T postgres psql -U webhook -d webhook -tAc "$1"
}

run_at() {
  local workers=$1
  docker compose up -d --scale worker="$workers" worker
  sleep 10
  k6 run --summary-export "/tmp/whk-load/k6-w${workers}.json" \
    -e API_KEY="$API_KEY" -e PROJECT="$PROJECT" \
    -e RATE="$RATE" -e DURATION="$DURATION" \
    scripts/load/ingest.js
  # Wait for the backlog to drain so the delivered count is final.
  until [ "$(psql_count "SELECT count(*) FROM deliveries WHERE status IN ('pending','in_flight')")" = "0" ]; do
    sleep 2
  done
  psql_count "SELECT count(*) FROM deliveries WHERE status='succeeded'" \
    > "/tmp/whk-load/delivered-w${workers}.txt"
}

{
  echo "# Load results"
  echo
  echo "Generated $(date -u +%FT%TZ) on $(uname -srm). Compose stack, mock-receiver in 200 mode. RATE=${RATE}/s for ${DURATION}."
  echo
} > "$OUT"

for w in 1 "$N"; do
  run_at "$w"
  {
    echo "## $w worker(s)"
    echo
    echo '```'
    jq '{rps: .metrics.http_reqs.values.rate, p95_ms: .metrics.http_req_duration.values["p(95)"], failed: .metrics.http_req_failed.values.rate}' "/tmp/whk-load/k6-w${w}.json"
    echo "delivered: $(cat /tmp/whk-load/delivered-w${w}.txt)"
    echo '```'
    echo
  } >> "$OUT"
done