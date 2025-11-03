#!/bin/sh
set -e

echo "Starting entrypoint: running Prisma migrations (if any)"

# If DATABASE_URL is not set, warn and skip migrations
if [ -z "$DATABASE_URL" ]; then
  echo "DATABASE_URL not set. Skipping migrations."
else
  # try to run migrations; if they fail, exit with error to avoid running app on wrong schema
  echo "Running: npx prisma migrate deploy"
  npx prisma migrate deploy
fi

echo "Migrations complete. Starting app"
exec node dist/index.js
