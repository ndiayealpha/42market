#!/usr/bin/env bash
# No-Docker alternative to `pnpm docker:up` for Postgres+PostGIS and Redis.
# Everything lives under .devtools/ (gitignored), installed without sudo:
# Postgres+PostGIS via a conda-forge env (micromamba), Redis built from
# source (no server package on conda-forge). See README's "Sans Docker"
# section. Postgres runs on 5433, not 5432, so it doesn't clash with a
# system/Homebrew Postgres another project might already have on 5432.
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DEVTOOLS_DIR="$ROOT_DIR/.devtools"
ENV_DIR="$DEVTOOLS_DIR/env"
DATA_DIR="$DEVTOOLS_DIR/data"
LOG_DIR="$DEVTOOLS_DIR/logs"
BIN_DIR="$DEVTOOLS_DIR/bin"
MICROMAMBA="$DEVTOOLS_DIR/micromamba"
REDIS_VERSION=8.12.0

PG_PORT=5433
REDIS_PORT=6379

setup() {
  mkdir -p "$DATA_DIR/pg" "$DATA_DIR/redis" "$LOG_DIR" "$BIN_DIR"

  if [ ! -x "$MICROMAMBA" ]; then
    echo "==> downloading micromamba (static binary, no install needed)"
    curl -sL -o "$MICROMAMBA" "https://github.com/mamba-org/micromamba-releases/releases/download/2.10.0-0/micromamba-osx-arm64"
    chmod +x "$MICROMAMBA"
  fi

  if [ ! -x "$ENV_DIR/bin/postgres" ]; then
    echo "==> installing postgresql + postgis from conda-forge (no sudo)"
    "$MICROMAMBA" create -y -p "$ENV_DIR" -c conda-forge postgresql postgis
  fi

  if [ ! -x "$BIN_DIR/redis-server" ]; then
    echo "==> building redis $REDIS_VERSION from source (no conda-forge server package, no sudo)"
    curl -sL -o "$DEVTOOLS_DIR/redis.tar.gz" "https://github.com/redis/redis/archive/refs/tags/${REDIS_VERSION}.tar.gz"
    tar xzf "$DEVTOOLS_DIR/redis.tar.gz" -C "$DEVTOOLS_DIR"
    make -C "$DEVTOOLS_DIR/redis-${REDIS_VERSION}" -j"$(sysctl -n hw.ncpu)"
    cp "$DEVTOOLS_DIR/redis-${REDIS_VERSION}/src/redis-server" "$DEVTOOLS_DIR/redis-${REDIS_VERSION}/src/redis-cli" "$BIN_DIR/"
  fi

  if [ ! -f "$DATA_DIR/pg/PG_VERSION" ]; then
    echo "==> initdb"
    "$ENV_DIR/bin/initdb" -D "$DATA_DIR/pg" -U postgres --auth=trust --no-locale --encoding=UTF8
  fi
}

start() {
  setup

  if "$ENV_DIR/bin/pg_ctl" -D "$DATA_DIR/pg" status >/dev/null 2>&1; then
    echo "==> postgres already running"
  else
    echo "==> starting postgres on :$PG_PORT"
    "$ENV_DIR/bin/pg_ctl" -D "$DATA_DIR/pg" -l "$LOG_DIR/postgres.log" -o "-p $PG_PORT -k /tmp" start
    "$ENV_DIR/bin/createdb" -h localhost -p "$PG_PORT" -U postgres 42markets 2>/dev/null || true
    "$ENV_DIR/bin/psql" -h localhost -p "$PG_PORT" -U postgres -d 42markets -c "CREATE EXTENSION IF NOT EXISTS postgis;" >/dev/null
  fi

  if "$BIN_DIR/redis-cli" -p "$REDIS_PORT" ping >/dev/null 2>&1; then
    echo "==> redis already running"
  else
    echo "==> starting redis on :$REDIS_PORT"
    "$BIN_DIR/redis-server" --port "$REDIS_PORT" --daemonize yes --dir "$DATA_DIR/redis" --logfile "$LOG_DIR/redis.log" --dbfilename dump.rdb
  fi

  echo
  echo "Ready. Make sure your .env has:"
  echo "  DATABASE_URL=postgresql://postgres:postgres@localhost:$PG_PORT/42markets"
  echo "  REDIS_URL=redis://localhost:$REDIS_PORT"
}

stop() {
  "$ENV_DIR/bin/pg_ctl" -D "$DATA_DIR/pg" stop -m fast 2>/dev/null || echo "postgres: not running"
  "$BIN_DIR/redis-cli" -p "$REDIS_PORT" shutdown nosave 2>/dev/null || echo "redis: not running"
}

status() {
  "$ENV_DIR/bin/pg_ctl" -D "$DATA_DIR/pg" status 2>&1 || true
  "$BIN_DIR/redis-cli" -p "$REDIS_PORT" ping 2>&1 || true
}

case "${1:-}" in
  start) start ;;
  stop) stop ;;
  status) status ;;
  setup) setup ;;
  *)
    echo "usage: $0 {start|stop|status}"
    exit 1
    ;;
esac
