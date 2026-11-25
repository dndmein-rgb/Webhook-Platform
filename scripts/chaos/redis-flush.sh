#!/usr/bin/env bash
# Wipe Redis entirely: queue state, rate limit buckets, concurrency slots, lockouts.
# The reconciler must rebuild the queue from Postgres.
source "$(dirname "$0")/lib.sh"

read -r PROJECT KEY _ < <(bootstrap); export PROJECT
for i in $(seq 1 20); do send_event "$KEY" "flush-$i" >/dev/null; done

docker compose exec -T redis redis-cli FLUSHALL
wait_for "all deliveries terminal after redis loss" \
  "[ \$(${PSQL[*]} \"SELECT count(*) FROM deliveries WHERE status IN ('pending','in_flight')\") = 0 ]" 300
assert_no_stuck_rows