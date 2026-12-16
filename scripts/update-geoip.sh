#!/bin/sh
# Downloads DB-IP's free "IP to City Lite" database (CC BY 4.0 — the site
# credits DB-IP in its footer) to data/geoip/dbip-city-lite.mmdb. apps/api
# reads it locally to guess a first-time visitor's town: the IP never leaves
# the server. Without it the site simply opens on Saint-Étienne.
# DB-IP publishes a new edition each month: run it monthly (cron on the host),
#   0 4 3 * * cd /srv/42markets && ./scripts/update-geoip.sh
# The API picks the new file up by itself, no restart needed.
set -eu
cd "$(dirname "$0")/.."
DIR="${GEOIP_DIR:-data/geoip}"
mkdir -p "$DIR"
TMP="$DIR/.download.mmdb"
for MONTH in "$(date +%Y-%m)" "$(date -d '1 month ago' +%Y-%m 2>/dev/null || date -v-1m +%Y-%m)"; do
  if curl -fsSL --retry 2 "https://download.db-ip.com/free/dbip-city-lite-$MONTH.mmdb.gz" | gunzip > "$TMP"; then
    mv "$TMP" "$DIR/dbip-city-lite.mmdb"
    echo "GeoIP database updated ($MONTH): $DIR/dbip-city-lite.mmdb"
    exit 0
  fi
done
rm -f "$TMP"
echo "GeoIP download failed — the previous database (if any) is kept." >&2
exit 1
