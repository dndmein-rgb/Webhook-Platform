#!/usr/bin/env bash
# Usage: DEPLOY_HOOK=./scripts/hooks/fly.sh ./scripts/deploy.sh <sha>
# The hook receives the sha and the registry prefix and performs the platform rollout.
set -euo pipefail

SHA=${1:?usage: deploy.sh <commit-sha>}
REGISTRY=${REGISTRY:-ghcr.io/dndmein-rgb/whk}
HOOK=${DEPLOY_HOOK:?set DEPLOY_HOOK to the platform rollout script}

for app in api worker mock-receiver; do
  if ! docker manifest inspect "$REGISTRY/$app:$SHA" >/dev/null 2>&1; then
    echo "refusing to deploy: image $REGISTRY/$app:$SHA not found" >&2
    exit 1
  fi
done

echo "verified images for $SHA; invoking $HOOK"
"$HOOK" "$SHA" "$REGISTRY"