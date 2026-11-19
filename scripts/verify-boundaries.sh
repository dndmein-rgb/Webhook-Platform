#!/usr/bin/env bash
set -euo pipefail

tmp="packages/domain/src/__boundary_violation.ts"
trap 'rm -f "$tmp"' EXIT

# packages/domain importing another package must be rejected.
echo 'import "../../observability/src/index";' > "$tmp"

if pnpm -s deps:check >/dev/null 2>&1; then
  echo "FAIL: deliberate layering violation was NOT caught"
  exit 1
fi
echo "OK: deliberate layering violation was rejected"