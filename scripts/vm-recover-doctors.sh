#!/usr/bin/env bash
# vm-recover-doctors.sh — restore the newest good backup on the VM.
#
# Use this after an update if doctor accounts, patient records or lab
# accounts disappeared.
#
#   sudo ~/veltruvia-repo/scripts/vm-recover-doctors.sh
#
# What it restores from the nightly tarball:
#   - the SQLite database (users, doctors, kv_store, audit_log, ...)
#   - the encrypted JSON stores next to the database:
#       patient-store   (patient logins: pat_<MRN>, lab logins: lab_<user>)
#       appointments-store, logs-store, messages-store, availability-store,
#       telehealth-rooms, telehealth-signals
#   - chain.json (audit hash chain)
#
# Safety:
#   - Looks in ~/veltruvia-backups for the newest tarball that has users and
#     (when available) patient or lab accounts in the patient store.
#   - Checks the backup integrity, the PHI key against the live .env, and
#     that the patient store decrypts with the live key.
#   - Saves every current runtime file first, so nothing is thrown away.
#   - Stops the service, swaps the files, starts the service, then checks
#     /health?deep=1.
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

# Prints: ok=<1|0> patients=<n> labs=<n>
# Reads either an encrypted store (<name>.enc.json, AES-256-GCM "v1.iv.tag.ct")
# or a legacy plaintext JSON store, using the live PHI key.
store_counts() {
  node --input-type=module - "$1" "$2" <<'NODE'
import { readFileSync } from 'node:fs';
import { createDecipheriv, createHash } from 'node:crypto';
const [storeFile, envFile] = process.argv.slice(2);

function readKey(envPath) {
  try {
    const line = readFileSync(envPath, 'utf8').split('\n').find(l => l.startsWith('PHI_ENCRYPTION_KEY='));
    if (!line) return null;
    let raw = line.slice('PHI_ENCRYPTION_KEY='.length).trim().replace(/^["']|["']$/g, '');
    if (/^[0-9a-fA-F]{64}$/.test(raw)) raw = raw.toLowerCase();
    if (/^[0-9a-f]{64}$/.test(raw)) return Buffer.from(raw, 'hex');
    if (raw.length >= 16) return Buffer.from(createHash('sha256').update(raw).digest('hex'), 'hex');
  } catch {}
  return null;
}

function decrypt(blob, key) {
  const m = /^v1\.([^.]+)\.([^.]+)\.([^.]+)$/.exec(blob.trim());
  if (!m) return null;
  try {
    const d = createDecipheriv('aes-256-gcm', key, Buffer.from(m[1], 'base64'));
    d.setAuthTag(Buffer.from(m[2], 'base64'));
    return JSON.parse(Buffer.concat([d.update(Buffer.from(m[3], 'base64')), d.final()]).toString('utf8'));
  } catch { return null; }
}

let data = null;
if (storeFile.endsWith('.enc.json')) {
  const key = readKey(envFile);
  if (key) data = decrypt(readFileSync(storeFile, 'utf8'), key);
} else {
  try { data = JSON.parse(readFileSync(storeFile, 'utf8')); } catch { data = null; }
}

if (!data || typeof data !== 'object') {
  console.log('ok=0 patients=0 labs=0');
  process.exit(0);
}
const keys = Object.keys(data);
const patients = keys.filter(k => /^pat_/.test(k) && !/^pat_tokens_/.test(k)).length;
const labs = keys.filter(k => /^lab_/.test(k) && !/^lab_(subs|tokens|pat)_/.test(k)).length;
console.log(`ok=1 patients=${patients} labs=${labs}`);
NODE
}

# Restore one file from the archive into the data dir, keeping ownership and
# clearing the opposite storage form (legacy .json vs .enc.json) so the app
# reads the restored copy, never a stale empty one.
restore_runtime_file() {
  local src="$1" dest_dir="$2" ref="$3"
  local base
  base=$(basename "$src")
  # Prefer the encrypted copy when the archive holds both forms.
  if [[ "$base" == *.json && "$base" != *.enc.json && -f "${src%.json}.enc.json" ]]; then
    echo "Skipped legacy copy (encrypted copy present): $base"
    return 0
  fi
  local dest="$dest_dir/$base"
  cp -f "$src" "$dest"
  chown --reference="$ref" "$dest" 2>/dev/null || true
  if [[ "$base" == *.enc.json ]]; then
    rm -f "$dest_dir/${base%.enc.json}.json"
  elif [[ "$base" == *.json ]]; then
    rm -f "$dest_dir/${base%.json}.enc.json"
  fi
  echo "Restored: $dest"
}

[[ -d "$APP_DIR" ]] || die "app dir not found: $APP_DIR"
[[ -f "$APP_DIR/.env" ]] || die ".env not found: $APP_DIR/.env"
[[ -d "$BACKUP_DIR" ]] || die "backup dir not found: $BACKUP_DIR"

LIVE_KEY=$(env_key "$APP_DIR/.env")
DB=$(db_path)
DATA_DIR=$(dirname "$DB")

TMP=$(mktemp -d /tmp/veltruvia-recover.XXXXXX)
trap 'rm -rf "$TMP"' EXIT

say "Looking for the newest backup with accounts and patient/lab data"
CHOSEN=""
CHOSEN_LABEL=""
CHOSEN_PATIENTS=0
CHOSEN_LABS=0
FALLBACK=""
FALLBACK_LABEL=""
FALLBACK_PATIENTS=0
FALLBACK_LABS=0

while IFS= read -r archive; do
  [[ -n "$archive" ]] || continue
  rm -rf "$TMP/x"
  mkdir -p "$TMP/x"
  if ! tar -xzf "$archive" -C "$TMP/x" 2>/dev/null; then
    echo "skip (cannot extract): $(basename "$archive")"
    continue
  fi
  DBFILE=$(find "$TMP/x" -type f -name '*.db' | head -1)
  if [[ -z "$DBFILE" ]]; then
    echo "skip (no .db): $(basename "$archive")"
    continue
  fi
  INTEG=$(check_integrity "$DBFILE" || echo error)
  if [[ "$INTEG" != "ok" ]]; then
    echo "skip (integrity=$INTEG): $(basename "$archive")"
    continue
  fi
  USERS=$(count_users "$DBFILE" || echo 0)
  if [[ "${USERS:-0}" -le 0 ]]; then
    echo "skip (users=0): $(basename "$archive")"
    continue
  fi
  BACKUP_ENV=$(find "$TMP/x" -maxdepth 3 -type f -name '.env' | head -1)
  BACKUP_KEY=""
  if [[ -n "$BACKUP_ENV" ]]; then BACKUP_KEY=$(env_key "$BACKUP_ENV"); fi
  if [[ -n "$LIVE_KEY" && -n "$BACKUP_KEY" && "$LIVE_KEY" != "$BACKUP_KEY" ]]; then
    echo "skip (PHI key mismatch with live .env): $(basename "$archive")"
    continue
  fi
  STORE=$(find "$TMP/x" -type f -name 'patient-store.enc.json' | head -1)
  [[ -n "$STORE" ]] || STORE=$(find "$TMP/x" -type f -name 'patient-store.json' | head -1)
  PATIENTS=0
  LABS=0
  if [[ -n "$STORE" ]]; then
    COUNTS=$(store_counts "$STORE" "$APP_DIR/.env" || echo 'ok=0 patients=0 labs=0')
    if [[ "$COUNTS" != ok=1* ]]; then
      echo "skip (patient store cannot be read with the live key): $(basename "$archive")"
      continue
    fi
    PATIENTS=$(printf '%s' "$COUNTS" | sed -n 's/.*patients=\([0-9]*\).*/\1/p')
    LABS=$(printf '%s' "$COUNTS" | sed -n 's/.*labs=\([0-9]*\).*/\1/p')
  fi
  echo "$(basename "$archive"): users=$USERS patients=${PATIENTS:-0} labs=${LABS:-0}"
  if [[ "${PATIENTS:-0}" -gt 0 || "${LABS:-0}" -gt 0 ]]; then
    CHOSEN="$archive"
    CHOSEN_LABEL="$(basename "$archive")"
    CHOSEN_PATIENTS=${PATIENTS:-0}
    CHOSEN_LABS=${LABS:-0}
    break
  fi
  if [[ -z "$FALLBACK" ]]; then
    FALLBACK="$archive"
    FALLBACK_LABEL="$(basename "$archive")"
    FALLBACK_PATIENTS=${PATIENTS:-0}
    FALLBACK_LABS=${LABS:-0}
  fi
done < <(ls -1t "$BACKUP_DIR"/veltruvia-backup-*.tar.gz 2>/dev/null)

if [[ -z "$CHOSEN" ]]; then
  CHOSEN="$FALLBACK"
  CHOSEN_LABEL="$FALLBACK_LABEL"
  CHOSEN_PATIENTS="$FALLBACK_PATIENTS"
  CHOSEN_LABS="$FALLBACK_LABS"
fi
[[ -n "$CHOSEN" ]] || die "no backup with users found in $BACKUP_DIR"

say "Chosen backup: $CHOSEN_LABEL (patients=$CHOSEN_PATIENTS labs=$CHOSEN_LABS)"
if [[ "${CHOSEN_PATIENTS:-0}" -eq 0 && "${CHOSEN_LABS:-0}" -eq 0 ]]; then
  echo "WARNING: no backup archive has a patient-store with patient or lab accounts."
  echo "         Listing the chosen archive so you can see what it holds:"
  tar -tzf "$CHOSEN" | head -40
fi

rm -rf "$TMP/chosen"
mkdir -p "$TMP/chosen"
tar -xzf "$CHOSEN" -C "$TMP/chosen"
DBFILE=$(find "$TMP/chosen" -type f -name '*.db' | head -1)
[[ -n "$DBFILE" ]] || die "chosen backup has no .db file"

STAMP=$(date -u +%Y%m%dT%H%M%SZ)
OWNER=$(stat -c '%u:%g' "$APP_DIR/.env" 2>/dev/null || echo '')
SAVE_DIR="$APP_DIR/backups/pre-recover-$STAMP"
mkdir -p "$SAVE_DIR"

say "Saving current runtime files (nothing is thrown away)"
if [[ -f "$DB" ]]; then
  cp -a "$DB" "$SAVE_DIR/$(basename "$DB")"
  [[ -f "$DB-wal" ]] && cp -a "$DB-wal" "$SAVE_DIR/" || true
  [[ -f "$DB-shm" ]] && cp -a "$DB-shm" "$SAVE_DIR/" || true
  echo "Current DB saved: $SAVE_DIR/$(basename "$DB")"
fi

# An old backup can have patient/lab logins but fewer doctor accounts than the
# live database. In that case keep the live database and restore only the
# stores (patient logins, appointments, ...) from the backup.
KEEP_CURRENT_DB=0
SAVED_DB="$SAVE_DIR/$(basename "$DB")"
if [[ -f "$SAVED_DB" && "$(check_integrity "$SAVED_DB" || echo error)" == "ok" ]]; then
  CURRENT_USERS=$(count_users "$SAVED_DB" || echo 0)
  CHOSEN_USERS=$(count_users "$DBFILE" || echo 0)
  if [[ "${CURRENT_USERS:-0}" -gt "${CHOSEN_USERS:-0}" ]]; then
    KEEP_CURRENT_DB=1
    echo "Current DB has more users ($CURRENT_USERS) than the backup ($CHOSEN_USERS)."
    echo "Keeping the current DB. Restoring only stores and chain."
  fi
fi
shopt -s nullglob
for f in "$DATA_DIR"/chain.json "$DATA_DIR"/*-store.json "$DATA_DIR"/*-store.enc.json "$DATA_DIR"/telehealth-*.json "$DATA_DIR"/telehealth-*.enc.json; do
  [[ -e "$f" ]] || continue
  cp -a "$f" "$SAVE_DIR/"
done
shopt -u nullglob

say "Stopping $SERVICE"
$SUDO systemctl stop "$SERVICE"

REF="$DB"
if [[ ! -f "$REF" ]]; then REF="$APP_DIR/.env"; fi

if [[ "$KEEP_CURRENT_DB" -eq 1 ]]; then
  # Keep the live database. Reset the WAL side files so SQLite reads the DB clean.
  rm -f "$DB-wal" "$DB-shm" "$DB.lock"
  echo "Kept current DB: $DB"
else
  cp -f "$DBFILE" "$DB"
  if [[ -n "$OWNER" ]]; then chown "$OWNER" "$DB" 2>/dev/null || true; else chown --reference="$REF" "$DB" 2>/dev/null || true; fi
  rm -f "$DB.lock" "$DB-wal" "$DB-shm"
  echo "Restored DB: $DB"
fi

shopt -s nullglob
RESTORED_STORES=0
while IFS= read -r f; do
  [[ -n "$f" ]] || continue
  if [[ "$KEEP_CURRENT_DB" -eq 1 && "$(basename "$f")" == "chain.json" ]]; then
    echo "Kept current chain.json (current DB kept)"
    continue
  fi
  restore_runtime_file "$f" "$DATA_DIR" "$REF"
  if [[ -n "$OWNER" ]]; then chown "$OWNER" "$DATA_DIR/$(basename "$f")" 2>/dev/null || true; fi
  RESTORED_STORES=$((RESTORED_STORES + 1))
done < <(find "$TMP/chosen" -type f \( -name '*-store.json' -o -name '*-store.enc.json' -o -name 'telehealth-*.json' -o -name 'telehealth-*.enc.json' -o -name 'chain.json' \))
# If the nightly archive carried no store copy, use the newest in-app store
# snapshot (app/backups/stores-*) the server itself wrote.
if ! find "$TMP/chosen" -type f -name 'patient-store*' | grep -q .; then
  STORE_DIR=$(ls -1dt "$APP_DIR"/backups/stores-* 2>/dev/null | head -1 || true)
  if [[ -n "$STORE_DIR" && -d "$STORE_DIR" ]]; then
    echo "Nightly archive has no patient store — using app store snapshot: $STORE_DIR"
    while IFS= read -r f; do
      [[ -n "$f" ]] || continue
      restore_runtime_file "$f" "$DATA_DIR" "$REF"
      if [[ -n "$OWNER" ]]; then chown "$OWNER" "$DATA_DIR/$(basename "$f")" 2>/dev/null || true; fi
      RESTORED_STORES=$((RESTORED_STORES + 1))
    done < <(find "$STORE_DIR" -maxdepth 1 -type f \( -name '*-store.json' -o -name '*-store.enc.json' -o -name 'telehealth-*.json' -o -name 'telehealth-*.enc.json' \))
  fi
fi
shopt -u nullglob
echo "Restored runtime files: $RESTORED_STORES"

say "Starting $SERVICE"
$SUDO systemctl restart "$SERVICE"

for _ in $(seq 1 30); do
  if curl -fsS -m 3 http://127.0.0.1:3000/health >/dev/null 2>&1; then break; fi
  sleep 1
done

BODY=$(curl -fsS -m 15 http://127.0.0.1:3000/health?deep=1 2>/dev/null || true)
[[ -n "$BODY" ]] || die "server did not answer /health?deep=1 after restore"
echo "$BODY"
say "Restore complete. Sign in again with your doctor, patient and lab accounts."
