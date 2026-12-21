#!/usr/bin/env bash
# Copies the LOCAL development data (database + uploaded files) into the
# PRE-PRODUCTION stack on the server. Run from the repo root on your machine:
#   ./scripts/preprod-push-data.sh ubuntu@<server> [/opt/42markets-preprod]
# Reads the local database (DATABASE_URL in .env) without changing it, sends
# a dump and an uploads archive over SSH, then runs scripts/preprod-restore.sh
# there — which replaces the pre-prod data only, never production's.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

HOST="${1:?usage: preprod-push-data.sh <user@server> [remote pre-prod dir]}"
REMOTE_DIR="${2:-/opt/42markets-preprod}"

DATABASE_URL="$(sed -n 's/^DATABASE_URL=//p' .env | tr -d '"')"
[ -n "$DATABASE_URL" ] || { echo "No DATABASE_URL in .env" >&2; exit 1; }
# Prisma's "?schema=…" isn't a libpq option.
DATABASE_URL="${DATABASE_URL%%\?*}"

PG_DUMP="$(command -v pg_dump || true)"
[ -n "$PG_DUMP" ] || PG_DUMP=".devtools/env/bin/pg_dump"
[ -x "$PG_DUMP" ] || { echo "pg_dump not found (install PostgreSQL client tools, or run scripts/local-db.sh setup)." >&2; exit 1; }

WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

echo "==> dumping the local database (read only)"
# Plain SQL, no owners/grants: loads into the pre-prod's PostGIS whatever the role names.
"$PG_DUMP" --no-owner --no-privileges --dbname="$DATABASE_URL" | gzip > "$WORK/42markets-local.sql.gz"

UPLOADS_ARG=""
if [ -d .data/uploads ]; then
  echo "==> archiving .data/uploads"
  tar -czf "$WORK/42markets-uploads.tar.gz" -C .data/uploads .
  UPLOADS_ARG="/tmp/42markets-uploads.tar.gz"
fi

echo "==> sending to $HOST"
scp -q "$WORK"/42markets-*.gz "$HOST:/tmp/"

echo "==> restoring into the pre-prod stack ($REMOTE_DIR)"
ssh "$HOST" "cd '$REMOTE_DIR' && ./scripts/preprod-restore.sh /tmp/42markets-local.sql.gz $UPLOADS_ARG; rm -f /tmp/42markets-local.sql.gz /tmp/42markets-uploads.tar.gz"
