#!/usr/bin/env node
// audit-chain.mjs — check the local audit chain against audit_log, and
// reconcile a gap by rebuilding the chain from the audit_log rows.
//
// Why: /health?deep=1 reports auditChain:"gap" when the file chain has fewer
// entries than audit_log. That is honest, but it gives the operator no way to
// see how big the gap is or to close it. This script does both.
//
// Check mode (default):
//   1. Reads chain.json and verifies every hash link (same formula as
//      src/blockchain/index.js).
//   2. Opens the database read-only and counts audit_log rows.
//   3. Prints status ok | gap | invalid, both counts, and the gap size.
//   Exit 0 = ok, 1 = gap or invalid, 2 = bad invocation or unreadable file.
//
// Reconcile mode (--reconcile):
//   1. Copies chain.json to chain.json.gap-<timestamp> — never deletes it.
//   2. Builds a new chain from every audit_log row in time order. The new
//      genesis records the old chain head, old length and archive name, so
//      the repair is visible in the chain itself.
//   3. Each rebuilt block is marked recovered:true. It is derived from the
//      database, not the original chain. That is why the archive is kept.
//
// Usage:
//   node scripts/audit-chain.mjs --db data/veltruvia.db --chain data/chain.json
//   node scripts/audit-chain.mjs --db data/veltruvia.db --chain data/chain.json --json
//   node scripts/audit-chain.mjs --db data/veltruvia.db --chain data/chain.json --reconcile
//
// Cron (daily, warn loudly on gap):
//   15 4 * * * cd /home/ubuntu/veltruvia-repo && /usr/bin/node scripts/audit-chain.mjs --db /home/ubuntu/veltruvia/app/data/veltruvia.db --chain /home/ubuntu/veltruvia/app/data/chain.json >> /var/log/veltruvia-audit-chain.log 2>&1
import { readFileSync, writeFileSync, existsSync, copyFileSync, renameSync } from 'node:fs';
import { join, resolve, dirname, basename } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const APP = join(ROOT, 'VELTRUVIA Server', 'resources', 'app');

const arg = (name, fallback = null) => {
  const eq = process.argv.find(a => a.startsWith(name + '='));
  if (eq) return eq.slice(name.length + 1) || fallback;
  const i = process.argv.indexOf(name);
  return i > -1 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
};
const flag = name => process.argv.includes(name);

const DB = resolve(arg('--db', process.env.DB_PATH || join(APP, 'data', 'veltruvia.db')));
const CHAIN = resolve(arg('--chain', join(dirname(DB), 'chain.json')));
const JSON_OUT = flag('--json');
const RECONCILE = flag('--reconcile');
const STAMP = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);

function die(msg, code = 2) { console.error('✗ ' + msg); process.exit(code); }
function hashBlock(b) {
  return createHash('sha256').update(`${b.index}${b.timestamp}${JSON.stringify(b.data)}${b.previousHash}`).digest('hex');
}

function readChainFile(file) {
  if (!existsSync(file)) die(`chain file not found: ${file}`);
  let parsed;
  try { parsed = JSON.parse(readFileSync(file, 'utf8')); }
  catch (e) { die(`chain file is not valid JSON: ${file} (${e.message})`); }
  if (!Array.isArray(parsed.chain) || parsed.chain.length === 0) die(`chain file has no blocks: ${file}`);
  return parsed.chain;
}

function verify(chain) {
  for (let i = 0; i < chain.length; i++) {
    const b = chain[i];
    if (!b || typeof b !== 'object') return { valid: false, error: `block ${i} is not an object` };
    if (b.hash !== hashBlock(b)) return { valid: false, error: `block ${i} hash mismatch` };
    if (i > 0 && b.previousHash !== chain[i - 1].hash) return { valid: false, error: `block ${i} previousHash mismatch` };
    if (i === 0 && b.previousHash !== '0'.repeat(64)) return { valid: false, error: 'genesis previousHash is not zero' };
  }
  return { valid: true };
}

async function readAuditRows(dbPath) {
  if (!existsSync(dbPath)) die(`database not found: ${dbPath}`);
  const sqlWasm = join(APP, 'node_modules', 'sql.js', 'dist', 'sql-wasm.js');
  if (!existsSync(sqlWasm)) die('sql.js not installed in the Server bundle — run npm ci there first');
  const initSqlJs = (await import(pathToFileURL(sqlWasm).href)).default;
  const SQL = await initSqlJs({ locateFile: f => join(APP, 'node_modules', 'sql.js', 'dist', f) });
  const db = new SQL.Database(readFileSync(dbPath));
  try {
    const res = db.exec("SELECT id, actor_id, actor_role, action, target_id, created_at FROM audit_log ORDER BY created_at ASC, id ASC");
    if (!res.length) return [];
    const cols = res[0].columns;
    return res[0].values.map(v => Object.fromEntries(cols.map((c, i) => [c, v[i]])));
  } finally {
    db.close();
  }
}

const chain = readChainFile(CHAIN);
const check = verify(chain);
const rows = await readAuditRows(DB);
const entryCount = Math.max(0, chain.length - 1);
const auditRows = rows.length;
const gap = Math.max(0, auditRows - entryCount);
const status = !check.valid ? 'invalid' : (gap > 0 ? 'gap' : 'ok');

if (JSON_OUT) {
  console.log(JSON.stringify({
    status, db: DB, chain: CHAIN, chainBlocks: chain.length, entryCount,
    auditRows, gap, valid: check.valid, error: check.error || null,
    head: chain[chain.length - 1]?.hash || null,
    lastBlockTimestamp: chain[chain.length - 1]?.timestamp || null,
  }, null, 2));
  process.exit(status === 'ok' ? 0 : 1);
}

console.log(`• database : ${DB}`);
console.log(`• chain    : ${CHAIN}`);
console.log(`• blocks   : ${chain.length} (${entryCount} entries after genesis)`);
console.log(`• audit_log: ${auditRows} rows`);
console.log(`• chain check: ${check.valid ? 'hash links ok' : 'INVALID — ' + check.error}`);

if (status === 'ok') {
  console.log('✓ audit chain covers every audit_log row');
  process.exit(0);
}
if (status === 'invalid') {
  console.error('✗ audit chain is invalid — do not reconcile over a corrupt chain without keeping the file; investigate first');
  process.exit(1);
}

console.error(`✗ audit chain gap: ${gap} audit_log row(s) have no chain entry`);
console.log('  This is honest: the chain was reset or truncated. Run again with --reconcile to');
console.log('  archive the old chain and rebuild it from the audit_log rows.');

if (!RECONCILE) process.exit(1);

// ── Reconcile ────────────────────────────────────────────────────────────
const oldHead = chain[chain.length - 1].hash;
const archive = `${CHAIN}.gap-${STAMP}`;
copyFileSync(CHAIN, archive);
const genesis = {
  index: 0,
  timestamp: new Date().toISOString(),
  data: {
    type: 'genesis',
    message: 'VELTRUVIA audit chain reconciled from audit_log',
    previousChainHead: oldHead,
    previousChainLength: chain.length,
    archivedTo: basename(archive),
  },
  previousHash: '0'.repeat(64),
  hash: '',
  app: 'system',
};
genesis.hash = hashBlock(genesis);
const rebuilt = [genesis];
for (const r of rows) {
  const block = {
    index: rebuilt.length,
    timestamp: r.created_at || new Date().toISOString(),
    data: {
      type: 'audit',
      action: r.action,
      details: {
        auditId: r.id,
        targetId: r.target_id || null,
        actorId: r.actor_id || null,
        actorRole: r.actor_role || null,
        recovered: true,
      },
      recovered: true,
    },
    previousHash: rebuilt[rebuilt.length - 1].hash,
    hash: '',
    app: 'server',
  };
  block.hash = hashBlock(block);
  rebuilt.push(block);
}
const tmp = `${CHAIN}.tmp-${process.pid}`;
writeFileSync(tmp, JSON.stringify({ chain: rebuilt }, null, 2));
renameSync(tmp, CHAIN);
const after = verify(readChainFile(CHAIN));
console.log(`✓ archived old chain to ${archive}`);
console.log(`✓ rebuilt chain: ${rebuilt.length} blocks (${rebuilt.length - 1} entries), links ${after.valid ? 'ok' : 'INVALID'}`);
console.log('  Rebuilt blocks are derived from audit_log and marked recovered:true.');
console.log('  Start the service (or reload it) so /health reads the new chain.');
process.exit(after.valid ? 0 : 1);
