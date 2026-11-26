#!/usr/bin/env bash
# Registers the chaos user if it does not exist. Idempotent.
set -euo pipefail
API=${API:-http://localhost:3000}
: "${CHAOS_EMAIL:=chaos@test.local}"
: "${CHAOS_PASSWORD:=chaos-password-123}"
export CHAOS_EMAIL CHAOS_PASSWORD

status=$(curl -s -o /dev/null -w '%{http_code}' -X POST "$API/v1/auth/register" \
  -H 'content-type: application/json' \
  -d "{\"email\":\"$CHAOS_EMAIL\",\"password\":\"$CHAOS_PASSWORD\"}")

case "$status" in
  201) echo "seeded $CHAOS_EMAIL" ;;
  409) echo "$CHAOS_EMAIL already exists" ;;
  *)   echo "seed failed with HTTP $status" >&2; exit 1 ;;
esac