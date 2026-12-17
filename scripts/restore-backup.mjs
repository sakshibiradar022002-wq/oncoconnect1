#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════
// VELTRUVIA backup restore — replaces the live veltruvia.db with a backup.
//
//   node scripts/restore-backup.mjs <backup.db> [--data-dir <dir>] [--yes]
//
//   • Stops a running VELTRUVIA Server.exe if present (it holds the DB).
//   • Verifies the backup is itself healthy (integrity_check) before
//     touching the live file.
//   • Keeps a safety copy of the current DB (never destroys data).
//   • Clears the stale writer lock so the next boot opens read-write.
//   • Records the restore in data/restore-history.log.
// ═══════════════════════════════════════════════════════════════════════
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import {
  existsSync, mkdirSync, copyFileSync, readFileSync, writeFileSync,
  statSync, unlinkSync, rmSync, readdirSync,
} from 'node:fs';
import { join, resolve, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);

function die(msg) { console.error('✗ ' + msg); process.exit(1); }
function log(msg) { console.log('• ' + msg); }

// ── Args ────────────────────────────────────────────────────────────────
const args = process.argv.slice(2);
const yes = args.includes('--yes');
const dataDirIdx = args.indexOf('--data-dir');
const appDirIdx = args.indexOf('--app-dir');
let dataDir = dataDirIdx !== -1
  ? resolve(args[dataDirIdx + 1])
  : (appDirIdx !== -1 ? resolve(args[appDirIdx + 1]) : join(REPO_ROOT, 'data'));

function envValue(file, key) {
  try {
    const line = readFileSync(file, 'utf8').split(/\r?\n/).find(l => l.startsWith(key + '='));
    if (!line) return '';
    return line.slice(key.length + 1).trim().replace(/^["']|["']$/g, '');
  } catch { return ''; }
}

// Respect DB_PATH from .env (on the VM it is chemocure.db, not veltruvia.db).
let dbFile = envValue(join(dataDir, '.env'), 'DB_PATH');
if (!dbFile) dbFile = 'veltruvia.db';
if (dbFile.startsWith('/') || /^[A-Za-z]:[\\/]/.test(dbFile)) {
  dataDir = dirname(dbFile);
  dbFile = basename(dbFile);
}

const backupArg = args.find((a, i) => {
  if (a.startsWith('--')) return false;
  if (dataDirIdx !== -1 && i === dataDirIdx + 1) return false;
  if (appDirIdx !== -1 && i === appDirIdx + 1) return false;
  return true;
});
if (!backupArg) {
  console.error('Usage: node scripts/restore-backup.mjs <backup.db> [--data-dir <dir>] [--app-dir <dir>] [--yes]');
  process.exit(1);
}
const backupPath = resolve(backupArg);
const liveDb = resolve(dataDir, dbFile);
const lockPath = liveDb + '.lock';

if (!existsSync(backupPath)) die(`Backup not found: ${backupPath}`);

// ── 1. Stop the server (it snapshots the DB every 5 s and would clobber us) ──
const tasklist = spawnSync('tasklist', [], { encoding: 'utf8' });
if (/VELTRUVIA Server\.exe/i.test(tasklist.stdout || '')) {
  if (!yes) {
    console.error('\n⚠ VELTRUVIA Server.exe is running. It must be stopped to restore.');
    console.error('  Re-run with --yes to stop it automatically.');
    process.exit(1);
  }
  log('Stopping VELTRUVIA Server.exe…');
  spawnSync('taskkill', ['/IM', 'VELTRUVIA Server.exe', '/F'], { encoding: 'utf8' });
  // Wait for the file handle to be released
  for (let i = 0; i < 10; i++) {
    try { copyFileSync(liveDb, liveDb + '.probe'); unlinkSync(liveDb + '.probe'); break; }
    catch { spawnSync('cmd', ['/c', 'timeout', '/t', '1', '/nobreak'], { stdio: 'ignore' }); }
  }
  log('Server stopped.');
}

// ── 2. Verify the backup is healthy before touching anything ────────────
log('Verifying backup integrity…');
let SQL;
try {
  const sqlJsDir = join(REPO_ROOT, 'VELTRUVIA Server', 'resources', 'app', 'node_modules', 'sql.js');
  SQL = await require(join(sqlJsDir, 'dist', 'sql-wasm.js'))({
    locateFile: f => join(sqlJsDir, 'dist', f),
  });
} catch (e) {
  die(`Could not load sql.js to verify the backup: ${e.message}`);
}
const backupBytes = readFileSync(backupPath);
const check = new SQL.Database(backupBytes);
const integrity = check.exec('PRAGMA integrity_check');
const integrityResult = integrity?.[0]?.values?.[0]?.[0];
check.close();
if (integrityResult !== 'ok') {
  die(`Backup FAILED integrity check (${integrityResult}) — refusing to restore a corrupt file.`);
}
// Count key tables so the user sees what they're getting back
const probe = new SQL.Database(backupBytes);
let tableCount = 0;
try {
  tableCount = probe.exec("SELECT COUNT(*) FROM sqlite_master WHERE type='table'")[0].values[0][0];
} catch { /* empty backup */ }
probe.close();
log(`Backup OK — integrity_check: ok, ${tableCount} tables, ${(backupBytes.length / 1024).toFixed(0)} KB.`);

// ── 3. Safety copy of the current live DB and stores (never destroy data) ─
mkdirSync(dataDir, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const safetyDir = join(dataDir, 'backups', `pre-restore-${stamp}`);
function saveCurrent(name) {
  const src = join(dataDir, name);
  if (!existsSync(src)) return;
  mkdirSync(safetyDir, { recursive: true });
  copyFileSync(src, join(safetyDir, name));
  log(`Current ${name} saved in ${safetyDir}`);
}
if (existsSync(liveDb)) {
  saveCurrent(basename(liveDb));
} else {
  log('No current live DB found (fresh restore).');
}
for (const name of readdirSync(dataDir)) {
  if (/^(patient|logs|messages|appointments|availability)-store(\.enc)?\.json$/.test(name) ||
      /^telehealth-(rooms|signals)(\.enc)?\.json$/.test(name) || name === 'chain.json') {
    saveCurrent(name);
  }
}

// ── 4. Restore DB + matching stores/chain when they exist ────────────────
copyFileSync(backupPath, liveDb);
log(`Restored ${backupPath} → ${liveDb}`);
try { rmSync(liveDb + '-wal', { force: true }); rmSync(liveDb + '-shm', { force: true }); } catch {}

const dbBase = basename(backupPath);
const tsMatch = /^veltruvia-(?:exit-|boot-)?([0-9T-]+(?:Z)?)\.db$/.exec(dbBase);
let storesRestored = 0;
function restoreStoreFiles(dir) {
  if (!existsSync(dir)) return 0;
  let n = 0;
  for (const name of readdirSync(dir)) {
    if (/^(patient|logs|messages|appointments|availability)-store(\.enc)?\.json$/.test(name) ||
        /^telehealth-(rooms|signals)(\.enc)?\.json$/.test(name) || name === 'chain.json') {
      copyFileSync(join(dir, name), join(dataDir, name));
      if (name.endsWith('.enc.json')) {
        try { rmSync(join(dataDir, name.replace(/\.enc\.json$/, '.json')), { force: true }); } catch {}
      }
      n++;
    }
  }
  return n;
}
// 1) In-app backups: backups/stores-<same timestamp>/ next to the DB backup.
const backupDir = dirname(backupPath);
const backupParts = readdirSync(backupDir).filter(f => f.startsWith('stores-'));
let matchedStores = null;
if (tsMatch) {
  const want = 'stores-' + tsMatch[1];
  if (backupParts.includes(want)) matchedStores = join(backupDir, want);
}
if (!matchedStores) {
  // Fallback: stores folder in the same directory or nearest to the backup file.
  matchedStores = join(backupDir, 'stores');
  if (!existsSync(matchedStores) && backupParts.length) {
    backupParts.sort((a, b) => statSync(join(backupDir, b)).mtimeMs - statSync(join(backupDir, a)).mtimeMs);
    matchedStores = join(backupDir, backupParts[0]);
  }
}
storesRestored += restoreStoreFiles(matchedStores);
// 2) Plain store files placed beside the backup DB.
storesRestored += restoreStoreFiles(backupDir);
if (storesRestored) log(`Restored ${storesRestored} store/chain file(s) from ${matchedStores || backupDir}`);
else log('No matching store snapshot found — only the database was restored. Patient/lab logins may need a repair.');

// ── 5. Clear any stale writer lock so the next boot opens read-write ────
try { rmSync(lockPath, { force: true }); log('Writer lock cleared.'); }
catch { /* already absent */ }

// ── 6. Record the restore (and store what was restored) ─────────────────
const histPath = join(dataDir, 'restore-history.log');
const line = `${new Date().toISOString()}  restored from ${backupPath} (${statSync(backupPath).size} bytes) by scripts/restore-backup.mjs\n`;
try { writeFileSync(histPath, line, { flag: 'a' }); } catch { /* best-effort */ }

console.log('\n✅ Restore complete. Start the VELTRUVIA Server and verify /health?deep=1 reports db:true.');
console.log('   All users were signed out by the restart — they can simply sign in again.');
