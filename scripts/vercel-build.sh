#!/usr/bin/env bash
# Vercel build: compiles both apps and, on production deployments only,
# migrates the database and loads the demo data if it is empty.
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."

npm run build --prefix backend
npm run build --prefix frontend

if [[ "${VERCEL_ENV:-}" == "production" ]]; then
  # Migrations take session-level locks, which need a direct (unpooled) connection.
  export DATABASE_URL="${DATABASE_URL_UNPOOLED:-${DATABASE_URL:?DATABASE_URL is required}}"
  npm run prisma:deploy --prefix backend
  npm run db:seed --prefix backend -- --if-empty
fi
