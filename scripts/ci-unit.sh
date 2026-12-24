#!/usr/bin/env bash
# CI unit step: push the schema when a database is available, run api + web with coverage,
# then merge the two summaries.
set -euo pipefail
if [ -n "${DATABASE_URL:-}" ]; then
  npm run db:push -- --force
fi
npm run coverage --workspaces --if-present
node scripts/coverage-merge.mjs
