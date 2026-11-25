#!/usr/bin/env bash
# SIGKILL a worker mid-batch. The reaper must release leased rows and the reconciler
# must re-enqueue them. Nothing may be lost or stuck.
source "$(dirname "$0")/lib.sh"

read -r PROJECT KEY _ < <(bootstrap); export PROJECT
for i in $(seq 1 50); do send_event "$KEY" "kill-$i" >/dev/null & done; wait

docker compose kill -s SIGKILL worker
sleep 5
docker compose up -d worker

wait_for "all deliveries terminal" \
  "[ \$(${PSQL[*]} \"SELECT count(*) FROM deliveries WHERE status IN ('pending','in_flight')\") = 0 ]" 300
assert_no_stuck_rows