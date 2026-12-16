#!/usr/bin/env bash
# vm-recover-doctors.sh — restore the newest good database backup on the VM.
#
# Use this after an update if doctor accounts or patient records disappeared.
#
#   sudo ~/veltruvia-repo/scripts/vm-recover-doctors.sh
#
# Safety:
#   - Looks in ~/veltruvia-backups for the newest tarball that has users.
#   - Checks the backup integrity and the PHI key against the live .env.
#   - Saves the current DB first, so nothing is thrown away.
#   - Stops the service, swaps the DB, starts the service, then checks
#     /health?deep=1 for the doctor count.
set -Eeuo pipefail

APP_DIR="${APP_DIR:-/home/ubuntu/veltruvia/app}"
BACKUP_DIR="${BACKUP_DIR:-/home/ubuntu/veltruvia-backups}"
SERVICE="${SERVICE:-veltruvia}"
if [[ $EUID -eq 0 ]]; then SUDO=""; else SUDO="sudo"; fi

say() { printf '\n== %s\n' "$*"; }
die() { printf '\nSTOP: %s\n' "$*" >&2; exit 1; }

env_key() {
  grep -E '^PHI_ENCRYPTION_KEY=' "$1" 2>/dev/null | tail -1 | cut -d= -f2- | tr -d '"' | tr -d "'" | tr -d '\r' || true
}

db_path() {
  local p
  p=$(grep -E '^DB_PATH=' "$APP_DIR/.env" 2>/dev/null | tail -1 | cut -d= -f2- | tr -d '"' | tr -d "'" | tr -d '\r' || true)
  p="${p:-$APP_DIR/chemocure.db}"
  [[ "$p" = /* ]] || p="$APP_DIR/$p"
  printf '%s' "$p"
}

count_users() {
  node --input-type=module - "$1" "$APP_DIR" <<'NODE'
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
const [dbFile, appDir] = process.argv.slice(2);
const dir = join(appDir, 'node_modules', 'sql.js', 'dist');
const initSqlJs = (await import(pathToFileURL(join(dir, 'sql-wasm.js')).href)).default;
const SQL = await initSqlJs({ locateFile: (f) => join(dir, f) });
const db = new SQL.Database(readFileSync(dbFile));
let n = 0;
try { n = db.exec('SELECT COUNT(*) FROM users')[0].values[0][0]; } catch {}
db.close();
console.log(n);
NODE
}

check_integrity() {
  node --input-type=module - "$1" "$APP_DIR" <<'NODE'
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
const [dbFile, appDir] = process.argv.slice(2);
const dir = join(appDir, 'node_modules', 'sql.js', 'dist');
const initSqlJs = (await import(pathToFileURL(join(dir, 'sql-wasm.js')).href)).default;
const SQL = await initSqlJs({ locateFile: (f) => join(dir, f) });
const db = new SQL.Database(readFileSync(dbFile));
const r = db.exec('PRAGMA integrity_check')[0]?.values?.[0]?.[0];
db.close();
console.log(r);
NODE
}

[[ -d "$APP_DIR" ]] || die "app dir not found: $APP_DIR"
[[ -f "$APP_DIR/.env" ]] || die ".env not found: $APP_DIR/.env"
[[ -d "$BACKUP_DIR" ]] || die "backup dir not found: $BACKUP_DIR"

LIVE_KEY=$(env_key "$APP_DIR/.env")
DB=$(db_path)

TMP=$(mktemp -d /tmp/veltruvia-recover.XXXXXX)
trap 'rm -rf "$TMP"' EXIT

say "Looking for the newest backup with accounts"
FOUND=""
FOUND_USERS=0
FOUND_BACKUP=""
while IFS= read -r archive; do
  [[ -n "$archive" ]] || continue
  rm -rf "$TMP/x"
  mkdir -p "$TMP/x"
  if ! tar -xzf "$archive" -C "$TMP/x" 2>/dev/null; then
    echo "skip (cannot extract): $archive"
    continue
  fi
  DBFILE=$(find "$TMP/x" -type f -name '*.db' | head -1)
  if [[ -z "$DBFILE" ]]; then
    echo "skip (no .db): $archive"
    continue
  fi
  INTEG=$(check_integrity "$DBFILE" || echo error)
  if [[ "$INTEG" != "ok" ]]; then
    echo "skip (integrity=$INTEG): $archive"
    continue
  fi
  USERS=$(count_users "$DBFILE" || echo 0)
  echo "$(basename "$archive"): users=$USERS"
  if [[ "${USERS:-0}" -gt 0 ]]; then
    BACKUP_KEY=$(env_key "$TMP/x/.env")
    if [[ -n "$LIVE_KEY" && -n "$BACKUP_KEY" && "$LIVE_KEY" != "$BACKUP_KEY" ]]; then
      echo "  key mismatch with live .env — cannot use this backup safely"
      continue
    fi
    FOUND="$DBFILE"
    FOUND_USERS=$USERS
    FOUND_BACKUP="$archive"
    break
  fi
done < <(ls -1t "$BACKUP_DIR"/veltruvia-backup-*.tar.gz 2>/dev/null)

[[ -n "$FOUND" ]] || die "no backup with users found in $BACKUP_DIR"

say "Chosen backup: $(basename "$FOUND_BACKUP") (users=$FOUND_USERS)"

STAMP=$(date -u +%Y%m%dT%H%M%SZ)
mkdir -p "$APP_DIR/backups"
if [[ -f "$DB" ]]; then
  cp -a "$DB" "$APP_DIR/backups/pre-recover-$STAMP.db"
  echo "Current DB saved: $APP_DIR/backups/pre-recover-$STAMP.db"
fi

say "Stopping $SERVICE"
$SUDO systemctl stop "$SERVICE"

cp -f "$FOUND" "$DB"
if [[ -f "$APP_DIR/backups/pre-recover-$STAMP.db" ]]; then
  chown --reference="$APP_DIR/backups/pre-recover-$STAMP.db" "$DB" 2>/dev/null || true
fi
rm -f "$DB.lock" "$DB-wal" "$DB-shm"

say "Starting $SERVICE"
$SUDO systemctl restart "$SERVICE"

for _ in $(seq 1 30); do
  if curl -fsS -m 3 http://127.0.0.1:3000/health >/dev/null 2>&1; then break; fi
  sleep 1
done

BODY=$(curl -fsS -m 15 http://127.0.0.1:3000/health?deep=1 2>/dev/null || true)
[[ -n "$BODY" ]] || die "server did not answer /health?deep=1 after restore"
echo "$BODY"
say "Restore complete. Sign in again with your doctor account."
