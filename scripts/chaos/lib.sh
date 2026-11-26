#!/usr/bin/env bash
set -euo pipefail

for tool in curl jq docker; do
  command -v "$tool" >/dev/null || { echo "missing required tool: $tool" >&2; exit 1; }
done
: "${CHAOS_EMAIL:=chaos@test.local}"
: "${CHAOS_PASSWORD:=chaos-password-123}"
export CHAOS_EMAIL CHAOS_PASSWORD

API=${API:-http://localhost:3000}
RECEIVER=${RECEIVER:-http://localhost:4000}
PSQL=(docker compose exec -T postgres psql -U webhook -d webhook -tAc)

log()  { printf '[chaos] %s\n' "$*"; }
fail() { printf '[chaos] FAIL: %s\n' "$*" >&2; exit 1; }

# Asserts no delivery is stuck: pending past due by more than the grace window,
# or in_flight past its lease. Grace is generous so slow CI doesn't flake.
assert_no_stuck_rows() {
  local stuck
  stuck=$("${PSQL[@]}" "
    SELECT count(*) FROM deliveries
    WHERE (status = 'pending' AND next_attempt_at < now() - interval '2 minutes')
       OR (status = 'in_flight' AND locked_until < now() - interval '2 minutes');
  ")
  [ "$stuck" = "0" ] || fail "$stuck deliveries stuck"
  log "no stuck deliveries"
}

wait_for() {
  local desc=$1 cmd=$2 timeout=${3:-120} waited=0
  until eval "$cmd" >/dev/null 2>&1; do
    waited=$((waited + 2))
    [ "$waited" -ge "$timeout" ] && fail "timed out waiting for: $desc"
    sleep 2
  done
  log "ok: $desc"
}

set_receiver_mode() {
  curl -fsS -X POST "$RECEIVER/__mode" -H 'content-type: application/json' \
    -d "{\"mode\":\"$1\"}" >/dev/null
}

# Creates a project, key, and endpoint pointing at the mock receiver.
# Prints the API key on stdout. Expects a registered user in $CHAOS_EMAIL/$CHAOS_PASSWORD.
bootstrap() {
  local access project key
  access=$(curl -fsS -X POST "$API/v1/auth/login" -H 'content-type: application/json' \
    -d "{\"email\":\"$CHAOS_EMAIL\",\"password\":\"$CHAOS_PASSWORD\"}" | jq -r .accessToken)
  project=$(curl -fsS -X POST "$API/v1/projects" -H "authorization: Bearer $access" \
    -H 'content-type: application/json' -d '{"name":"chaos"}' | jq -r .id)
  key=$(curl -fsS -X POST "$API/v1/projects/$project/api-keys" \
    -H "authorization: Bearer $access" -H 'content-type: application/json' \
    -d '{"name":"chaos","scopes":["events:write","endpoints:write"]}' | jq -r .key)
  curl -fsS -X POST "$API/v1/projects/$project/endpoints" \
    -H "authorization: Bearer $access" -H 'content-type: application/json' \
    -d '{"url":"http://mock-receiver:4000/hook","eventTypes":["*"],"timeoutMs":2000}' >/dev/null
  echo "$project $key $access"
}

send_event() {
  local key=$1 idem=$2
  curl -fsS -X POST "$API/v1/projects/${PROJECT:?}/events" \
    -H "authorization: Bearer $key" -H "idempotency-key: $idem" \
    -H 'content-type: application/json' \
    -d "{\"type\":\"order.created\",\"payload\":{\"n\":\"$idem\"}}"
}