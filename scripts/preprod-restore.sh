#!/bin/sh
# Replaces the PRE-PRODUCTION data with a dump and an uploads archive (made by
# scripts/preprod-push-data.sh). Run on the server from the pre-prod checkout:
#   ./scripts/preprod-restore.sh /tmp/42markets-local.sql.gz /tmp/42markets-uploads.tar.gz
# Touches only the "42markets-preprod" Compose project: its database is
# dropped and recreated, its uploads volume emptied and refilled. Production
# (project "42markets") is never addressed.
set -eu
cd "$(dirname "$0")/.."

DUMP="${1:?usage: preprod-restore.sh <dump.sql.gz> [uploads.tar.gz]}"
UPLOADS="${2:-}"
[ -f "$DUMP" ] || { echo "No such dump: $DUMP" >&2; exit 1; }
[ -f .env.preprod ] || { echo "Missing .env.preprod: run this from the pre-prod checkout." >&2; exit 1; }

compose() { docker compose -f docker-compose.preprod.yml --env-file .env.preprod "$@"; }
grep -q '^name: 42markets-preprod$' docker-compose.preprod.yml \
  || { echo "Refusing: docker-compose.preprod.yml isn't the 42markets-preprod project." >&2; exit 1; }

POSTGRES_USER="$(sed -n 's/^POSTGRES_USER=//p' .env.preprod)"
POSTGRES_DB="$(sed -n 's/^POSTGRES_DB=//p' .env.preprod)"

echo "==> stopping the pre-prod app (database kept running)"
compose up -d postgres redis
compose stop preprod-web preprod-api worker || true

echo "==> recreating the pre-prod database $POSTGRES_DB"
compose exec -T postgres dropdb -U "$POSTGRES_USER" --if-exists --force "$POSTGRES_DB"
compose exec -T postgres createdb -U "$POSTGRES_USER" "$POSTGRES_DB"

echo "==> loading $DUMP"
# The local pg_dump may be newer than the server's psql: its \restrict/\unrestrict
# guard lines (a pg_dump 17.6+ feature) are dropped, the dump being our own.
gunzip -c "$DUMP" | sed -E '/^\\(un)?restrict /d' | compose exec -T postgres psql -q -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" >/dev/null

echo "==> flushing the pre-prod Redis (stale jobs and caches)"
compose exec -T redis redis-cli FLUSHALL >/dev/null

if [ -n "$UPLOADS" ]; then
  [ -f "$UPLOADS" ] || { echo "No such archive: $UPLOADS" >&2; exit 1; }
  echo "==> replacing the pre-prod uploads"
  volume="42markets-preprod_uploads"
  docker volume inspect "$volume" >/dev/null 2>&1 || docker volume create "$volume" >/dev/null
  docker run --rm -v "$volume":/data -v "$(cd "$(dirname "$UPLOADS")" && pwd)":/in:ro alpine \
    sh -c "find /data -mindepth 1 -delete && tar -xzf /in/$(basename "$UPLOADS") -C /data"
  # The archive keeps the Mac's owner ids: hand the files back to the API's
  # non-root user, or every new upload fails (500) on a read-only directory.
  compose run --rm --no-deps -T -u 0 --entrypoint sh preprod-api -c "chown -R appuser:appgroup /data/uploads"
fi

echo "==> starting the pre-prod app (pending migrations apply first)"
compose up -d
echo "Done. Pre-prod now holds the copied data."
