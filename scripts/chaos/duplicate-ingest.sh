#!/usr/bin/env bash
# Ten concurrent requests with one idempotency key must create exactly one event.
source "$(dirname "$0")/lib.sh"

read -r PROJECT KEY _ < <(bootstrap); export PROJECT
for i in $(seq 1 10); do send_event "$KEY" "same-key" >/dev/null 2>&1 & done; wait

count=$(${PSQL[*]} "SELECT count(*) FROM events WHERE project_id='$PROJECT' AND idempotency_key='same-key'")
[ "$count" = "1" ] || fail "expected 1 event, got $count"
log "ok: exactly one event for one idempotency key"