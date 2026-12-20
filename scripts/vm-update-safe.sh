#!/usr/bin/env bash
# vm-update-safe.sh — update the live VELTRUVIA server on the VM from GitHub
# without touching the database, .env, backups or uploaded files.
#
#   sudo ~/veltruvia-repo/scripts/vm-update-safe.sh            # latest main
#   sudo REF=v2.7.13 ~/veltruvia-repo/scripts/vm-update-safe.sh
#
# What it does:
#   1. Stops the service (this flushes the DB cleanly).
#   2. Saves a copy of the live DB to ~/veltruvia-backups/pre-update-*.db.
#   3. Replaces only source folders (src, public, electron, scripts).
#   4. Starts the service and checks /health?deep=1.
#
# It NEVER runs rsync --delete on the app root and NEVER copies *.db, .env,
# backups/, data/, chain.json, patient/lab stores or node_modules into place.
set -Eeuo pipefail

APP_DIR="${APP_DIR:-/home/ubuntu/veltruvia/app}"
BACKUP_DIR="${BACKUP_DIR:-/home/ubuntu/veltruvia-backups}"
SERVICE="${SERVICE:-veltruvia}"
REF="${REF:-main}"
REPO_SLUG="${REPO_SLUG:-sakshibiradar022002-wq/oncoconnect1}"
if [[ $EUID -eq 0 ]]; then SUDO=""; else SUDO="sudo"; fi

say() { printf '\n== %s\n' "$*"; }
die() { printf '\nSTOP: %s\n' "$*" >&2; exit 1; }

db_path() {
  local p
  p=$(grep -E '^DB_PATH=' "$APP_DIR/.env" 2>/dev/null | tail -1 | cut -d= -f2- | tr -d '"' | tr -d "'" | tr -d '\r' || true)
  p="${p:-$APP_DIR/chemocure.db}"
  [[ "$p" = /* ]] || p="$APP_DIR/$p"
  printf '%s' "$p"
}

deep_health() {
  curl -fsS -m 15 http://127.0.0.1:3000/health?deep=1 2>/dev/null || true
}

say "Checking paths"
[[ -d "$APP_DIR" ]] || die "app dir not found: $APP_DIR"
[[ -f "$APP_DIR/.env" ]] || die ".env not found: $APP_DIR/.env (do not update without it)"

TMP=$(mktemp -d /tmp/veltruvia-update.XXXXXX)
trap 'rm -rf "$TMP"' EXIT

say "Downloading $REPO_SLUG @ $REF"
curl -fsSL -o "$TMP/src.tar.gz" \
  "https://codeload.github.com/$REPO_SLUG/tar.gz/${REF}"
tar -xzf "$TMP/src.tar.gz" -C "$TMP"
SRC_ROOT=$(find "$TMP" -maxdepth 1 -mindepth 1 -type d ! -name 'src' | head -1)
APP_SRC="$SRC_ROOT/VELTRUVIA Server/resources/app"
[[ -d "$APP_SRC/src" ]] || die "source bundle missing in download"

say "Stopping $SERVICE (flushes the database first)"
$SUDO systemctl stop "$SERVICE"

DB=$(db_path)
DATA_DIR=$(dirname "$DB")
mkdir -p "$BACKUP_DIR"
STAMP=$(date -u +%Y%m%dT%H%M%SZ)
SAVE_DIR="$BACKUP_DIR/pre-update-$STAMP"
if [[ -f "$DB" ]]; then
  mkdir -p "$SAVE_DIR"
  cp -a "$DB" "$SAVE_DIR/$(basename "$DB")"
  [[ -f "$DB-wal" ]] && cp -a "$DB-wal" "$SAVE_DIR/" || true
  [[ -f "$DB-shm" ]] && cp -a "$DB-shm" "$SAVE_DIR/" || true
  shopt -s nullglob
  for f in "$DATA_DIR"/chain.json "$DATA_DIR"/*-store.json "$DATA_DIR"/*-store.enc.json "$DATA_DIR"/telehealth-*.json "$DATA_DIR"/telehealth-*.enc.json; do
    [[ -e "$f" ]] || continue
    cp -a "$f" "$SAVE_DIR/"
  done
  shopt -u nullglob
  echo "Runtime data saved: $SAVE_DIR (DB + patient/lab stores + chain)"
else
  echo "No DB at $DB — nothing to copy (first start?)"
fi

say "Backing up current source for rollback"
ROLLBACK_DIR="$BACKUP_DIR/pre-update-$STAMP/source"
mkdir -p "$ROLLBACK_DIR"
[[ -d "$APP_DIR/src" ]] && cp -a "$APP_DIR/src" "$ROLLBACK_DIR/"
[[ -d "$APP_DIR/public" ]] && cp -a "$APP_DIR/public" "$ROLLBACK_DIR/"
[[ -d "$APP_DIR/electron" ]] && cp -a "$APP_DIR/electron" "$ROLLBACK_DIR/"

say "Installing source only (runtime files stay untouched)"
rsync -a --delete "$APP_SRC/src/" "$APP_DIR/src/"
rsync -a --delete --exclude downloads/ "$APP_SRC/public/" "$APP_DIR/public/"
if [[ -d "$APP_SRC/electron" ]]; then
  rsync -a --delete "$APP_SRC/electron/" "$APP_DIR/electron/"
fi
if [[ -d "$SRC_ROOT/scripts" ]]; then
  rsync -a "$SRC_ROOT/scripts/" "$APP_DIR/scripts/"
fi
if [[ -d "$APP_SRC/scripts" ]]; then
  rsync -a "$APP_SRC/scripts/" "$APP_DIR/scripts/"
fi
OLD_LOCK_HASH=""
[[ -f "$APP_DIR/package-lock.json" ]] && OLD_LOCK_HASH=$(sha256sum "$APP_DIR/package-lock.json" | awk '{print $1}')
cp -a "$APP_SRC/package.json" "$APP_DIR/package.json"
cp -a "$APP_SRC/package-lock.json" "$APP_DIR/package-lock.json"
NEW_LOCK_HASH=$(sha256sum "$APP_DIR/package-lock.json" | awk '{print $1}')
PREV_LOCK_HASH=$(cat "$APP_DIR/.node_modules_lock_hash" 2>/dev/null || true)
[[ -z "$PREV_LOCK_HASH" ]] && PREV_LOCK_HASH="$OLD_LOCK_HASH"

NEED_INSTALL=0
if [[ ! -d "$APP_DIR/node_modules" || ! -d "$APP_DIR/node_modules/express" || ! -d "$APP_DIR/node_modules/sql.js" ]]; then
  NEED_INSTALL=1
fi
if [[ -n "$PREV_LOCK_HASH" && "$PREV_LOCK_HASH" != "$NEW_LOCK_HASH" ]]; then
  NEED_INSTALL=1
fi

if [[ "$NEED_INSTALL" -eq 1 ]]; then
  say "Installing production dependencies"
  (cd "$APP_DIR" && npm ci --omit=dev --ignore-scripts)
fi
printf '%s\n' "$NEW_LOCK_HASH" > "$APP_DIR/.node_modules_lock_hash"

say "Starting $SERVICE"
$SUDO systemctl restart "$SERVICE"

for _ in $(seq 1 30); do
  if curl -fsS -m 3 http://127.0.0.1:3000/health >/dev/null 2>&1; then break; fi
  sleep 1
done
BODY=$(deep_health)
if [[ -z "$BODY" ]]; then
  echo "Health check failed. Rolling back source..."
  if [[ -d "$ROLLBACK_DIR/src" ]]; then
    rsync -a --delete "$ROLLBACK_DIR/src/" "$APP_DIR/src/"
    [[ -d "$ROLLBACK_DIR/public" ]] && rsync -a --delete "$ROLLBACK_DIR/public/" "$APP_DIR/public/"
    [[ -d "$ROLLBACK_DIR/electron" ]] && rsync -a --delete "$ROLLBACK_DIR/electron/" "$APP_DIR/electron/"
    $SUDO systemctl restart "$SERVICE"
    sleep 3
    echo "Rollback attempted. Check health manually."
  fi
  die "server did not answer /health?deep=1"
fi
echo "$BODY"

say "Done. The database, patient/lab stores and .env were not replaced or deleted."
