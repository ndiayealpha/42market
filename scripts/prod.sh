#!/bin/sh
# Shortcut for the production stack, run from the repo root on the server:
#   ./scripts/prod.sh up -d --build     # first start / update (built on the server)
#   ./scripts/prod.sh ps                # status
#   ./scripts/prod.sh logs -f worker    # follow the jobs
# Any docker compose subcommand works. See docs/deploiement.md.
set -eu
cd "$(dirname "$0")/.."
[ -f .env.prod ] || { echo "Missing .env.prod (cp .env.prod.example .env.prod, then fill it in)." >&2; exit 1; }
exec docker compose -f docker-compose.prod.yml --env-file .env.prod "$@"
