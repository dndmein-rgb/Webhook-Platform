#!/usr/bin/env bash
# Receiver is unreachable; deliveries must retry and then succeed once it returns.
source "$(dirname "$0")/lib.sh"

read -r PROJECT KEY _ < <(bootstrap); export PROJECT
docker compose stop mock-receiver
for i in 1 2 3; do send_event "$KEY" "down-$i" >/dev/null; done
sleep 20
docker compose start mock-receiver
wait_for "receiver healthy" "curl -fsS $RECEIVER/livez"

wait_for "all deliveries succeeded" \
  "[ \$(${PSQL[*]} \"SELECT count(*) FROM deliveries d JOIN events e ON e.id=d.event_id WHERE e.project_id='$PROJECT' AND d.status<>'succeeded'\") = 0 ]" 300
assert_no_stuck_rows