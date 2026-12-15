#!/usr/bin/env node
/**
 * erase-subject.mjs — one auditable "erase this patient" bundle.
 *
 * DATA-GOVERNANCE §4 listed scripted erasure as a TODO. This is that script:
 * it finds every row that names a patient MRN, reports what it would remove,
 * and — only with --apply — deletes it after taking a VACUUM INTO backup.
 *
 *   # what would be removed (nothing is written)
 *   node scripts/erase-subject.mjs --db /home/ubuntu/veltruvia/app/chemocure.db --mrn ABC123
 *
 *   # erase, with the reason recorded
 *   node scripts/erase-subject.mjs --db … --mrn ABC123 --apply \
 *     --reason "DPDP erasure request 2026-12-01, verified against photo ID"
 *
 * STOP THE SERVICE FIRST if it runs the in-memory sql.js backend: it snapshots
 * over the file on shutdown and would put the records back.
 *
 * What is removed: rows in any table with a `patient_mrn`/`mrn` column that
 * equals the MRN, plus the patient's `kv_store` keys (`pat_<MRN>` and any
 * `<owner>::<MRN>` entry: record, appointments, notes).
 *
 * What is deliberately kept, and is printed in the report:
 *   • audit_log rows — the evidence that access happened. Erasing them would
 *     make the deletion of a record invisible.
 *   • blockchain anchor hashes — append-only and hash-only; they cannot be
 *     unwritten and contain no identifiers (RISK-REGISTER S8). This is
 *     disclosed to patients rather than pretended away.
 *   • backups already taken — they expire by retention; a copy of a record
 *     inside an offline archive is not reachable by the clinic's systems.
 *
 * Exit: 0 done (or dry run printed) · 1 refused/error · 2 nothing matched.
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { createRequire } from 'node:module';

const APP_DIR = process.env.APP_DIR || resolve('VELTRUVIA Server/resources/app');

function arg(name, fallback = null) {
  const eq = process.argv.find(a => a.startsWith(name + '='));
  if (eq) return eq.slice(name.length + 1) || fallback;
  const i = process.argv.indexOf(name);
  return i > -1 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

const DB_PATH = resolve(arg('--db', process.env.DB_PATH || join(APP_DIR, 'chemocure.db')));
const MRN = String(arg('--mrn') || '').trim().toUpperCase();
const REASON = arg('--reason');
const APPLY = process.argv.includes('--apply');
const REPORT_DIR = resolve(arg('--report-dir', join(dirname(DB_PATH), 'erase-reports')));

function fail(msg) {
  console.error(`❌ ${msg}`);
  process.exit(1);
}

if (!MRN) fail('pass --mrn <MRN>');
if (MRN.length > 40) fail('MRN looks wrong (longer than 40 characters)');
if (!existsSync(DB_PATH)) fail(`database not found: ${DB_PATH}`);
if (APPLY && !REASON) fail('--apply requires --reason "<why>" — an erasure with no stated basis is not auditable');

async function openDb(path) {
  try {
    const { DatabaseSync } = await import('node:sqlite');
    return { db: new DatabaseSync(path), driver: 'node:sqlite' };
  } catch { /* Node < 22.5 — fall back to the app's driver */ }
  const req = createRequire(join(APP_DIR, 'package.json'));
  const Database = req('better-sqlite3');
  return { db: new Database(path), driver: 'better-sqlite3' };
}

const { db, driver } = await openDb(DB_PATH);
const now = () => new Date().toISOString();
const all = (sql, ...params) => db.prepare(sql).all(...params);
const run = (sql, ...params) => db.prepare(sql).run(...params);

// ── Discover what names this patient ──────────────────────────────
const tables = all("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")
  .map(r => r.name);
const targets = [];
for (const table of tables) {
  if (table === 'audit_log') continue;            // evidence, not data
  let columns = [];
  try { columns = all(`PRAGMA table_info("${table}")`).map(c => String(c.name)); } catch { continue; }
  const col = columns.find(c => c === 'patient_mrn') || columns.find(c => c === 'mrn');
  if (!col) continue;
  const [{ n }] = all(`SELECT COUNT(*) AS n FROM "${table}" WHERE UPPER("${col}") = ?`, MRN);
  targets.push({ table, column: col, rows: Number(n) });
}

// kv_store: the record itself lives under `pat_<MRN>`, and per-patient entries
// are suffixed `::<MRN>` (appointments, notes, timeline).
let kvRows = [];
const hasKv = tables.includes('kv_store');
if (hasKv) {
  kvRows = all(
    'SELECT k FROM kv_store WHERE UPPER(k) = ? OR UPPER(k) LIKE ?',
    `PAT_${MRN}`, `%::${MRN}`
  ).map(r => r.k);
}

// ── Report ────────────────────────────────────────────────────────
const total = targets.reduce((a, t) => a + t.rows, 0) + kvRows.length;
console.log(`[erase] driver      ${driver}`);
console.log(`[erase] database    ${DB_PATH}`);
console.log(`[erase] subject     ${MRN}`);
console.log(`[erase] mode        ${APPLY ? 'APPLY' : 'dry run (add --apply to erase)'}`);
for (const t of targets) console.log(`  ${String(t.rows).padStart(5)}  ${t.table}.${t.column}`);
console.log(`  ${String(kvRows.length).padStart(5)}  kv_store keys  ${kvRows.slice(0, 6).join(', ')}${kvRows.length > 6 ? ', …' : ''}`);
console.log(`[erase] audit_log rows referencing this subject are kept (evidence): ${
  Number(all("SELECT COUNT(*) AS n FROM audit_log WHERE UPPER(target_id) = ?", MRN)[0].n)
}`);

if (total === 0) {
  console.log('[erase] nothing matched — no change made');
  process.exit(2);
}
if (!APPLY) {
  console.log('[erase] dry run — nothing written. Re-run with --apply --reason "…"');
  process.exit(0);
}

// ── Apply ─────────────────────────────────────────────────────────
const stamp = now().replace(/[-:]/g, '').replace(/\.\d+Z$/, '');
const backupPath = `${DB_PATH}.pre-erase-${stamp}.db`;
try {
  db.exec(`VACUUM INTO '${backupPath.replace(/'/g, "''")}'`);
  console.log(`[erase] backup      ${backupPath}`);
} catch (err) {
  fail(`could not take the pre-erase backup (${err.message}); refusing to delete anything`);
}

let deleted = 0;
for (const t of targets) {
  if (!t.rows) continue;
  const res = run(`DELETE FROM "${t.table}" WHERE UPPER("${t.column}") = ?`, MRN);
  deleted += Number(res?.changes || 0);
}
for (const key of kvRows) {
  const res = run('DELETE FROM kv_store WHERE k = ?', key);
  deleted += Number(res?.changes || 0);
}

// The erasure itself is an audit event: id, actor, action, target, time.
const detailNote = `${REASON} | rows=${deleted} | backup=${backupPath}`;
run(
  `INSERT INTO audit_log (id, actor_id, actor_role, action, target_id, detail_enc, ip, created_at)
   VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  `erase-${stamp}`, 'operator', 'operator', 'privacy.erase_subject', MRN,
  JSON.stringify({ reason: REASON, deleted, backup: backupPath, at: now() }), null, now()
);

mkdirSync(REPORT_DIR, { recursive: true });
const reportPath = join(REPORT_DIR, `erase-${MRN}-${stamp}.json`);
writeFileSync(reportPath, JSON.stringify({
  subject: MRN,
  reason: REASON,
  at: now(),
  rowsDeleted: deleted,
  tables: targets,
  kvStoreKeys: kvRows.length,
  backup: backupPath,
  kept: {
    auditLog: 'rows retained as evidence of access',
    blockchain: 'hash-only anchors are append-only and contain no identifiers',
    backups: 'earlier backups expire by retention; they are not reachable by the clinic systems',
  },
}, null, 2) + '\n');

console.log(`[erase] deleted     ${deleted} row(s)`);
console.log(`[erase] report      ${reportPath}`);
console.log('[erase] kept        audit_log rows, hash-only chain anchors, existing backups (see report)');
process.exit(0);
