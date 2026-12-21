#!/bin/sh
# Shortcut for the pre-production stack, run from the PRE-PROD checkout on the
# server (e.g. /opt/42markets-preprod, on the branch to test):
#   ./scripts/preprod.sh up -d --build    # first start / update
#   ./scripts/preprod.sh ps               # status
#   ./scripts/preprod.sh logs -f preprod-api
#   ./scripts/preprod.sh stop             # free its memory when unused
# Any docker compose subcommand works. See docs/deploiement.md, "Pré-production".
set -eu
cd "$(dirname "$0")/.."
[ -f .env.preprod ] || { echo "Missing .env.preprod (cp .env.preprod.example .env.preprod, then fill it in)." >&2; exit 1; }
exec docker compose -f docker-compose.preprod.yml --env-file .env.preprod "$@"
