#!/usr/bin/env bash
set -euo pipefail
N=${N:-4}
OUT=docs/load-results.md
mkdir -p docs

run_at() {
  local workers=$1
  docker compose up -d --scale worker="$workers" worker
  sleep 10
  k6 run --summary-export "/tmp/k6-w${workers}.json" \
    -e API_KEY="$API_KEY" -e PROJECT="$PROJECT" \
    scripts/load/ingest.js
  docker compose exec -T postgres psql -U webhook -d webhook -tAc \
    "SELECT count(*) FROM deliveries WHERE status='succeeded'" \
    > "/tmp/delivered-w${workers}.txt"
}

{
  echo "# Load results"
  echo
  echo "Generated $(date -u +%FT%TZ) on $(uname -srm). Compose stack, mock-receiver in 200 mode."
  echo
} > "$OUT"

for w in 1 "$N"; do
  run_at "$w"
  {
    echo "## $w worker(s)"
    echo
    echo '```'
    jq '{rps: .metrics.http_reqs.values.rate, p95_ms: .metrics.http_req_duration.values["p(95)"], failed: .metrics.http_req_failed.values.rate}' "/tmp/k6-w${w}.json"
    echo "delivered: $(cat /tmp/delivered-w${w}.txt)"
    echo '```'
    echo
  } >> "$OUT"
done