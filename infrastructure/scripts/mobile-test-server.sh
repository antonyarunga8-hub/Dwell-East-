#!/usr/bin/env bash
# Used by the mobile build workflow: builds the website and serves it on :3000 with an empty in-memory store.
set -euo pipefail
pnpm --filter @dwell-east/web build
(cd apps/web && nohup pnpm exec next start -p 3000 > "$RUNNER_TEMP/web.log" 2>&1 &)
for _ in $(seq 60); do curl -fsS http://localhost:3000/api/health > /dev/null 2>&1 && exit 0; sleep 2; done
cat "$RUNNER_TEMP/web.log"; exit 1
