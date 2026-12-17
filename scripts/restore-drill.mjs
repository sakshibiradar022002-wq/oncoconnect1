// restore-drill.mjs — scheduled proof that the backups actually restore.
//
// Phase 6 of the rebuild plan: the manual drill in STANDBY-RUNBOOK.md §7
// becomes a cron job that does the work and appends a row. A backup you have
// never restored is a hope, not a backup.
//
// What it does, in order, and refuses to skip:
//   1. Picks the newest backup (or the one you name) and materialises the DB
//      in a scratch directory. Accepts a bare *.db or the nightly
//      veltruvia-backup-*.tar.gz archive (the DB is extracted from it).
//      The live DB is never the target.
//   2. Opens the copy read-only and runs PRAGMA integrity_check.
//   3. Restores it through scripts/restore-backup.mjs into the scratch dir,
//      which is the same code path a real recovery uses.
//   4. Counts the tables and the core rows (users / audit_log / kv_store).
//   5. Decrypts one PHI blob with the live key, proving the backup is usable
//      and not just structurally intact. Without a key it reports SKIPPED
//      rather than pretending it passed.
//   6. Appends one TSV row to data/restore-drill.log and, with --ledger, one
//      Markdown row to data/restore-drill-ledger.md. Both live under data/,
//      which is gitignored, so a cron run never leaves the repo dirty (a
//      dirty tree would block the next `git pull --ff-only` deploy). Use
//      --runbook only by hand when you want the tracked §7 table updated.
//
// Usage (on the VM, from the repo):
//   node scripts/restore-drill.mjs                       # newest backup
//   node scripts/restore-drill.mjs --backup <file.db>
//   node scripts/restore-drill.mjs --source /home/ubuntu/veltruvia-backups
//   node scripts/restore-drill.mjs --ledger              # also append a Markdown row (gitignored)
//   node scripts/restore-drill.mjs --runbook             # also append the tracked §7 row (manual use)
//   node scripts/restore-drill.mjs --keep                # keep scratch dir
//
// Cron (weekly, Sunday 03:30 — after the 02:15 backup and 02:45 offsite):
//   30 3 * * 0 cd /home/ubuntu/veltruvia-repo && /usr/bin/node scripts/restore-drill.mjs --ledger >> /var/log/veltruvia-restore-drill.log 2>&1
//
// Exit: 0 drill passed · 1 drill failed · 2 bad invocation.
import { existsSync, mkdirSync, copyFileSync, readFileSync, readdirSync, statSync,
  appendFileSync, writeFileSync, rmSync } from 'node:fs';
import { join, resolve, dirname, basename } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { createDecipheriv } from 'node:crypto';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const APP = join(ROOT, 'VELTRUVIA Server', 'resources', 'app');

const arg = (name, fallback = null) => {
  const eq = process.argv.find(a => a.startsWith(name + '='));
  if (eq) return eq.slice(name.length + 1) || fallback;
  const i = process.argv.indexOf(name);
  return i > -1 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
};
const flag = name => process.argv.includes(name);

const KEEP = flag('--keep');
const LEDGER = flag('--ledger');
const RUNBOOK = flag('--runbook');
const SOURCE = resolve(arg('--source', join(process.env.HOME || '/home/ubuntu', 'veltruvia-backups')));
const STAMP = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const SCRATCH = resolve(arg('--scratch', join('/tmp', `veltruvia-drill-${STAMP}`)));
const DATA_DIR = join(SCRATCH, 'data');
const STARTED_AT = Date.now();

function die(msg, code = 1) { console.error('✗ ' + msg); process.exit(code); }
function log(msg) { console.log('• ' + msg); }

// ── 1. Choose the backup ─────────────────────────────────────────────────
let backup = arg('--backup');
if (backup) {
  backup = resolve(backup);
} else {
  if (!existsSync(SOURCE)) die(`backup source not found: ${SOURCE}`, 2);
  const candidates = readdirSync(SOURCE)
    .filter(f => /\.(db|tar\.gz)$/i.test(f))
    .map(f => ({ f, m: statSync(join(SOURCE, f)).mtimeMs }))
    .sort((a, b) => b.m - a.m);
  if (!candidates.length) die(`no *.db or *.tar.gz backups in ${SOURCE}`, 2);
  backup = join(SOURCE, candidates[0].f);
}
if (!existsSync(backup)) die(`backup not found: ${backup}`, 2);
log(`backup: ${backup} (${(statSync(backup).size / 1024).toFixed(0)} KB)`);

// ── 2. Materialise the DB + load sql.js ──────────────────────────────────
mkdirSync(DATA_DIR, { recursive: true });

function findFile(dir, re) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) { const hit = findFile(p, re); if (hit) return hit; }
    else if (re.test(name)) return p;
  }
  return null;
}

let seeded;
if (/\.tar\.gz$/i.test(backup)) {
  // The nightly veltruvia-backup.timer writes a tarball, not a bare .db.
  const extractDir = join(SCRATCH, 'extract');
  mkdirSync(extractDir, { recursive: true });
  const r = spawnSync('tar', ['-xzf', backup, '-C', extractDir], { encoding: 'utf8' });
  if (r.status !== 0) die(`tar failed to extract ${basename(backup)}: ${r.stderr || r.stdout}`);
  const found = findFile(extractDir, /\.db$/i);
  if (!found) die(`archive ${basename(backup)} contains no .db file`);
  seeded = join(DATA_DIR, basename(found));
  copyFileSync(found, seeded);
  log(`archive: ${basename(backup)} -> ${basename(found)}`);
} else {
  seeded = join(DATA_DIR, basename(backup));
  copyFileSync(backup, seeded);
}

let fail = 0;
const notes = [];

// ── chain.json assertion (item 5) ──────────────────────────────────────
// The nightly tarball also carries chain.json. Prove it restores and is
// parseable, so a silent chain reset surfaces in the drill instead of only
// in /health?deep=1. A bare .db backup has no chain.json — skipped.
let chainBlocks = null;
const extractDir = join(SCRATCH, 'extract');
if (existsSync(extractDir)) {
  const chainFile = join(extractDir, 'chain.json');
  if (existsSync(chainFile)) {
    try {
      const parsed = JSON.parse(readFileSync(chainFile, 'utf8'));
      chainBlocks = Array.isArray(parsed.chain) ? parsed.chain.length : 0;
      log(`chain.json: ${chainBlocks} blocks (genesis ${parsed.chain?.[0]?.timestamp ?? 'n/a'})`);
      notes.push(`chain=${chainBlocks}`);
      if (chainBlocks < 1) { fail++; notes.push('chain_empty'); }
    } catch (e) { fail++; notes.push(`chain_parse_error=${e.message}`); }
  } else {
    log('chain.json: not present in archive (skipped)');
  }
}

const sqlWasm = join(APP, 'node_modules', 'sql.js', 'dist', 'sql-wasm.js');
if (!existsSync(sqlWasm)) die('sql.js not installed in the Server bundle — run npm ci there first', 2);
const initSqlJs = (await import(pathToFileURL(sqlWasm).href)).default;
const SQL = await initSqlJs({ locateFile: f => join(APP, 'node_modules', 'sql.js', 'dist', f) });

function open(path) { return new SQL.Database(readFileSync(path)); }
function one(db, sql) {
  try { const r = db.exec(sql); return r.length ? r[0].values[0][0] : null; } catch { return null; }
}

// ── 3. integrity_check on the copy ───────────────────────────────────────
{
  const db = open(seeded);
  const ok = one(db, 'PRAGMA integrity_check');
  const tables = one(db, "SELECT COUNT(*) FROM sqlite_master WHERE type='table'");
  db.close();
  if (String(ok).toLowerCase() !== 'ok') { fail++; notes.push(`integrity_check=${ok}`); }
  log(`integrity_check: ${ok} · tables: ${tables}`);
  notes.push(`integrity=${ok}`, `tables=${tables}`);
}

// ── 4. Restore through the real recovery path ────────────────────────────
{
  const r = spawnSync(process.execPath, [
    join(ROOT, 'scripts', 'restore-backup.mjs'), seeded,
    '--data-dir', DATA_DIR, '--yes',
  ], { encoding: 'utf8' });
  if (r.status !== 0) { fail++; notes.push(`restore_exit=${r.status}`); }
  else log('restore-backup.mjs: ok');
  if (r.status !== 0) console.error(r.stderr || r.stdout || '');
}

// ── 5. Core row counts on the restored DB ────────────────────────────────
let restoredDb = null;
{
  const restored = join(DATA_DIR, 'veltruvia.db');
  const target = existsSync(restored) ? restored : seeded;
  restoredDb = open(target);
  const counts = {
    users: one(restoredDb, 'SELECT COUNT(*) FROM users'),
    audit_log: one(restoredDb, 'SELECT COUNT(*) FROM audit_log'),
    kv_store: one(restoredDb, 'SELECT COUNT(*) FROM kv_store'),
  };
  log(`restored rows: users=${counts.users} audit_log=${counts.audit_log} kv_store=${counts.kv_store}`);
  notes.push(`users=${counts.users}`, `audit=${counts.audit_log}`);
  if (!Number(counts.users)) { fail++; notes.push('users=0'); }
}

// ── 6. PHI decrypt proof ─────────────────────────────────────────────────
let phi = 'SKIPPED';
{
  const envPath = join(process.env.APP_DIR || '/home/ubuntu/veltruvia/app', '.env');
  const readEnv = k => {
    if (process.env[k]) return process.env[k];
    if (!existsSync(envPath)) return null;
    const line = readFileSync(envPath, 'utf8').split(/\r?\n/).find(l => l.startsWith(k + '='));
    return line ? line.slice(k.length + 1).trim().replace(/^["']|["']$/g, '') : null;
  };
  const keyHex = readEnv('PHI_ENCRYPTION_KEY');
  let blob = null;
  try { blob = one(restoredDb, "SELECT name_enc FROM users WHERE name_enc IS NOT NULL LIMIT 1"); } catch {}
  if (!keyHex || !/^[0-9a-fA-F]{64}$/.test(keyHex)) {
    notes.push('phi=skipped(no key)');
  } else if (!blob) {
    notes.push('phi=skipped(no blob)');
  } else {
    try {
      const [v, ivB64, tagB64, ctB64] = String(blob).split('.');
      if (v !== 'v1') throw new Error(`unexpected blob version ${v}`);
      const d = createDecipheriv('aes-256-gcm', Buffer.from(keyHex, 'hex'), Buffer.from(ivB64, 'base64'));
      d.setAuthTag(Buffer.from(tagB64, 'base64'));
      const plain = Buffer.concat([d.update(Buffer.from(ctB64, 'base64')), d.final()]);
      if (!plain.length) throw new Error('empty plaintext');
      phi = 'ok'; notes.push('phi=ok');
      log('PHI decrypt: ok');
    } catch (e) {
      fail++; phi = 'FAIL'; notes.push(`phi=${e.message}`);
      log(`PHI decrypt: FAIL (${e.message})`);
    }
  }
  if (phi === 'SKIPPED') log('PHI decrypt: SKIPPED (no key/blob) — run this on the VM with the live .env');
}
if (restoredDb) restoredDb.close();

// ── 7. Record it ─────────────────────────────────────────────────────────
const status = fail ? 'FAIL' : 'PASS';
const elapsedSec = ((Date.now() - STARTED_AT) / 1000).toFixed(1);
notes.push(`duration_s=${elapsedSec}`);
const row = [new Date().toISOString(), basename(backup), status, notes.join(' ')].join('\t');
const drillLog = join(ROOT, 'data', 'restore-drill.log');
mkdirSync(dirname(drillLog), { recursive: true });
appendFileSync(drillLog, row + '\n');
log(`appended to ${drillLog} (took ${elapsedSec}s)`);

const mdRow = `| ${new Date().toISOString().slice(0, 10)} | \`${basename(backup)}\` | restored to scratch: ${status} | restore-drill.mjs | ${elapsedSec}s; ${notes.join(', ')} |`;

if (LEDGER) {
  // Gitignored ledger: safe to write from cron.
  const ledger = join(ROOT, 'data', 'restore-drill-ledger.md');
  mkdirSync(dirname(ledger), { recursive: true });
  if (!existsSync(ledger)) {
    appendFileSync(ledger, '# Restore drill ledger\n\n| Date | Snapshot | Result | Run by | Notes |\n|---|---|---|---|---|\n');
  }
  appendFileSync(ledger, mdRow + '\n');
  log(`appended ledger row to ${ledger}`);
}

if (RUNBOOK) {
  const md = join(ROOT, 'STANDBY-RUNBOOK.md');
  if (existsSync(md)) {
    const src = readFileSync(md, 'utf8');
    // Insert above the "_pending_" placeholder row, keeping the table intact.
    if (src.includes('| _pending_ |')) {
      writeFileSync(md, src.replace('| _pending_ |', `${mdRow}\n| _pending_ |`));
      log('appended §7 row to STANDBY-RUNBOOK.md (tracked file — commit it)');
    } else {
      log('STANDBY-RUNBOOK.md has no _pending_ placeholder — skipped §7 row');
    }
  }
}

if (!KEEP) { try { rmSync(SCRATCH, { recursive: true, force: true }); } catch {} }
else log(`scratch kept: ${SCRATCH}`);

console.log(`\n${fail ? '✗ DRILL FAILED' : '✓ DRILL PASSED'} — ${notes.join(' ')}`);
process.exit(fail ? 1 : 0);
