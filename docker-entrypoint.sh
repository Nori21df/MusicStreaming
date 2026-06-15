#!/bin/sh
set -e

echo "==> Applying database migrations..."
npx prisma migrate deploy

echo "==> Scanning music library (${MUSIC_DIR:-/music})..."
# Non-fatal: if the library is empty or unreachable the server still starts.
npm run scan || echo "WARN: initial scan failed, continuing startup."

echo "==> Starting Next.js server on port ${PORT:-3000}..."
exec npm run start
