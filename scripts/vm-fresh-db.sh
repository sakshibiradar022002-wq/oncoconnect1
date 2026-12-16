#!/usr/bin/env bash
# vm-fresh-db.sh — start a new empty database from today.
#
# The old database, patient/lab stores, appointments and audit chain are NOT
# deleted. They are moved to app/backups/archive-<stamp>/ so you can restore
# them later.
#
# What is kept:
#   - .env (keys and settings)
#   - uploads, downloads, node_modules, source code
#   - all old nightly backups in ~/veltruvia-backups
#
# What is moved to the archive folder:
#   - the SQLite database (+ -wal, -shm, .lock)
#   - *-store.json / *-store.enc.json (patient, lab, appointment stores)
#   - telehealth-*.json / telehealth-*.enc.json
#   - chain.json (audit hash chain)
set -Eeuo pipefail

APP_DIR="${APP_DIR:-/home/ubuntu/veltruvia/app}"
SERVICE="${SERVICE:-veltruvia}"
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

[[ -d "$APP_DIR" ]] || die "app dir not found: $APP_DIR"
[[ -f "$APP_DIR/.env" ]] || die ".env not found: $APP_DIR/.env"

DB=$(db_path)
DATA_DIR=$(dirname "$DB")
STAMP=$(date -u +%Y%m%dT%H%M%SZ)
ARCHIVE="$APP_DIR/backups/archive-$STAMP"
mkdir -p "$ARCHIVE"

say "Stopping $SERVICE"
$SUDO systemctl stop "$SERVICE"

say "Moving the old database and stores to the archive (nothing is deleted)"
MOVED=0
shopt -s nullglob
for f in "$DB" "$DB-wal" "$DB-shm" "$DB.lock" \
         "$DATA_DIR"/chain.json \
         "$DATA_DIR"/*-store.json "$DATA_DIR"/*-store.enc.json \
         "$DATA_DIR"/telehealth-*.json "$DATA_DIR"/telehealth-*.enc.json; do
  [[ -e "$f" ]] || continue
  cp -a "$f" "$ARCHIVE/"
  rm -f "$f"
  echo "Archived: $(basename "$f")"
  MOVED=$((MOVED + 1))
done
shopt -u nullglob
chown --reference="$APP_DIR/.env" "$ARCHIVE" "$ARCHIVE"/* 2>/dev/null || true

if [[ "$MOVED" -eq 0 ]]; then
  echo "No old runtime files found. The server will create a new database."
fi
echo "Archive folder: $ARCHIVE"
echo "Files archived: $MOVED"

say "Starting $SERVICE with a new empty database"
$SUDO systemctl restart "$SERVICE"

for _ in $(seq 1 30); do
  if curl -fsS -m 3 http://127.0.0.1:3000/health >/dev/null 2>&1; then break; fi
  sleep 1
done

BODY=$(curl -fsS -m 15 http://127.0.0.1:3000/health?deep=1 2>/dev/null || true)
[[ -n "$BODY" ]] || die "server did not answer /health?deep=1 after reset"
echo "$BODY"

say "New database started. Old data is saved in: $ARCHIVE"
echo "Register your doctor, patient and lab accounts again in the new database."
echo "To restore the old data later, copy the files from the archive folder back."
