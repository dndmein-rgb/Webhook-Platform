#!/usr/bin/env bash
# An endpoint that resolves to a private address must be rejected at creation.
# Creating it under dev-permissive flags would hide the protection, so this runs only
# against the strict (production) config.
source "$(dirname "$0")/lib.sh"

read -r PROJECT KEY ACCESS < <(bootstrap)
status=$(curl -s -o /tmp/resp.json -w '%{http_code}' -X POST \
  "$API/v1/projects/$PROJECT/endpoints" \
  -H "authorization: Bearer $ACCESS" -H 'content-type: application/json' \
  -d '{"url":"https://169.254.169.254/latest/meta-data","eventTypes":["*"]}')
[ "$status" = "422" ] || fail "expected 422 for metadata address, got $status"
log "ok: metadata address rejected"