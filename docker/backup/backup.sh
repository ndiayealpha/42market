#!/bin/sh
# Daily backup loop (service "backup" in docker-compose.prod.yml): a custom-
# format pg_dump (restore with pg_restore, see docs/deploiement.md) and a tar
# of the uploaded files, then old backups are pruned. First run at start-up.
set -eu

RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-14}"

backup() {
  stamp="$(date -u +%Y%m%d-%H%M%S)"
  echo "[backup] ${stamp}: starting"
  pg_dump --format=custom --no-owner --file="/backups/db-${stamp}.dump.partial"
  mv "/backups/db-${stamp}.dump.partial" "/backups/db-${stamp}.dump"
  if [ -d /data/uploads ]; then
    tar -czf "/backups/uploads-${stamp}.tar.gz.partial" -C /data uploads
    mv "/backups/uploads-${stamp}.tar.gz.partial" "/backups/uploads-${stamp}.tar.gz"
  fi
  find /backups -maxdepth 1 -type f \( -name 'db-*.dump' -o -name 'uploads-*.tar.gz' \) -mtime "+${RETENTION_DAYS}" -delete
  echo "[backup] ${stamp}: done"
}

while true; do
  backup || echo "[backup] FAILED — will retry in 1 hour" >&2
  # Retry sooner after a failure, otherwise once a day.
  if [ -n "$(find /backups -maxdepth 1 -name 'db-*.dump' -mmin -60 2>/dev/null)" ]; then sleep 86400; else sleep 3600; fi
done
