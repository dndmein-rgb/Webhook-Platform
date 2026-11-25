#!/usr/bin/env bash
# Receiver accepts connections but never responds. Timeouts must classify as retryable,
# and the per-endpoint concurrency cap must keep other work moving.
source "$(dirname "$0")/lib.sh"

read -r PROJECT KEY _ < <(bootstrap); export PROJECT
set_receiver_mode hang
for i in 1 2 3; do send_event "$KEY" "hang-$i" >/dev/null; done
sleep 30
assert_no_stuck_rows

set_receiver_mode 200
wait_for "backlog drains after recovery" \
  "[ \$(${PSQL[*]} \"SELECT count(*) FROM deliveries WHERE status IN ('pending','in_flight')\") = 0 ]" 300