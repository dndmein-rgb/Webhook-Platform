#!/usr/bin/env bash
# Restart Postgres while traffic flows. Clients must reconnect and no outbox row may be lost.
source "$(dirname "$0")/lib.sh"

read -r PROJECT KEY _ < <(bootstrap); export PROJECT
for i in $(seq 1 30); do send_event "$KEY" "pg-$i" >/dev/null 2>&1 || true; done &
sleep 3
docker compose restart postgres
wait; # ingest errors during the restart are expected; we check the outcome, not the requests

wait_for "postgres ready" "docker compose exec -T postgres pg_isready -U webhook"
wait_for "outbox drained" \
  "[ \$(${PSQL[*]} \"SELECT count(*) FROM outbox_messages WHERE status='pending'\") = 0 ]" 180
assert_no_stuck_rows