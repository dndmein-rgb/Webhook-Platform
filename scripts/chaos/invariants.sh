#!/usr/bin/env bash
source "$(dirname "$0")/lib.sh"
assert_no_stuck_rows
dup=$(${PSQL[*]} "SELECT count(*) FROM (SELECT dedupe_key FROM deliveries GROUP BY dedupe_key HAVING count(*) > 1) t")
[ "$dup" = "0" ] || fail "$dup duplicated dedupe keys"
log "invariants hold"