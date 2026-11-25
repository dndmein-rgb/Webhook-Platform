#!/usr/bin/env bash
# Receiver returns 429 with Retry-After. The retry must not fire before the advertised delay.
source "$(dirname "$0")/lib.sh"

read -r PROJECT KEY _ < <(bootstrap); export PROJECT
set_receiver_mode 429
send_event "$KEY" "ra-1" >/dev/null
sleep 3
early=$(${PSQL[*]} "SELECT count(*) FROM delivery_attempts da JOIN deliveries d ON d.id=da.delivery_id JOIN events e ON e.id=d.event_id WHERE e.idempotency_key='ra-1' AND da.created_at > now() - interval '3 seconds'")
log "attempts in first 3s: $early (expect 1; Retry-After is 5s)"
[ "$early" -le 1 ] || fail "retried before Retry-After elapsed"

set_receiver_mode 200
wait_for "delivered after 429" \
  "[ \$(${PSQL[*]} \"SELECT count(*) FROM deliveries d JOIN events e ON e.id=d.event_id WHERE e.idempotency_key='ra-1' AND d.status='succeeded'\") = 1 ]" 120