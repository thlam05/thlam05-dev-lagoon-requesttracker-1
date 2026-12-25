#!/usr/bin/env bash
# CI unit step: push the schema when a database is available, run api + web with coverage,
# then merge the two summaries. Each workspace writes coverage/lcov.info next to its summary;
# the code scan reads those files.
set -euo pipefail
if [ -n "${DATABASE_URL:-}" ]; then
  npm run db:push
fi
npm run coverage --workspaces --if-present -- \
  --coverage.reporter=text --coverage.reporter=json-summary --coverage.reporter=lcov
node scripts/coverage-merge.mjs
