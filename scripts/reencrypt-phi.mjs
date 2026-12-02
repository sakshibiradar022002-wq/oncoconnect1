// reencrypt-phi.mjs — move every PHI blob onto the newest key in the ring.
//
// Phase 4 of the rebuild plan: blobs are already `v1.iv.tag.ct` (version
// prefixed), so a rotation is a read-with-old-key / write-with-new-key pass.
// This script does that pass and nothing else.
//
// Safety properties, in order of importance:
//   1. DRY RUN BY DEFAULT. It prints what it would change and exits 0. Pass
//      --apply to write. A rotation is not a thing to do by accident.
//   2. It refuses to run unless PHI_KEYS contains at least two versions — a
//      re-encryption with one key has nothing to do and probably means the
//      operator forgot to add the new key.
//   3. It verifies every rewritten blob decrypts under the new key before the
//      transaction commits; a single failure rolls the whole table back.
//   4. It prints counts only. No key material, no plaintext, ever.
//
// Run on the app host, with the app stopped or quiesced:
//   node scripts/reencrypt-phi.mjs                 # dry run
//   node scripts/reencrypt-phi.mjs --apply         # rotate
//   node scripts/verify-phi.mjs                    # proof, read-only
//
// Exit: 0 ok/nothing to do · 1 failure · 2 bad invocation.
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const APPLY = argv.includes('--apply');
const dbArg = argv.indexOf('--db');
const dbPath = dbArg > -1 ? resolve(argv[dbArg + 1]) : join(root, 'data', 'veltruvia.db');
const envArg = argv.indexOf('--env');
const envPath = envArg > -1 ? resolve(argv[envArg + 1]) : join(root, '.env');

if (!existsSync(dbPath)) {
  console.error(`❌ database not found: ${dbPath}`);
  process.exit(2);
}

// ── Key ring (mirrors src/crypto.js parsePhiKeys exactly) ────────────────
function readEnv(k) {
  if (!existsSync(envPath)) return null;
  const line = readFileSync(envPath, 'utf8').split(/\r?\n/).find(l => l.startsWith(k + '='));
  return line ? line.slice(k.length + 1).trim().replace(/^["']|["']$/g, '') : null;
}

function parseRing() {
  const ring = {};
  const envKeys = process.env.PHI_KEYS || readEnv('PHI_KEYS');
  if (envKeys) {
    for (const pair of envKeys.split(',')) {
      const [ver, hex] = pair.trim().split(':');
      if (ver && hex && /^[0-9a-fA-F]{64}$/.test(hex)) ring[ver.trim()] = Buffer.from(hex.trim(), 'hex');
    }
  }
  if (Object.keys(ring).length === 0) {
    const single = process.env.PHI_ENCRYPTION_KEY || readEnv('PHI_ENCRYPTION_KEY');
    if (single && /^[0-9a-fA-F]{64}$/.test(single)) ring.v1 = Buffer.from(single, 'hex');
  }
  return ring;
}

const RING = parseRing();
const VERSIONS = Object.keys(RING).sort();
if (VERSIONS.length < 2) {
  console.error('❌ PHI_KEYS must define at least two versions (old + new) to rotate.');
  console.error('   Example: PHI_KEYS=v1:<old hex>,v2:<new hex>');
  process.exit(2);
}
const NEWEST = VERSIONS[VERSIONS.length - 1];
const NEWEST_KEY = RING[NEWEST];

function decrypt(blob) {
  const [v, ivB64, tagB64, ctB64] = String(blob).split('.');
  const key = RING[v];
  if (!key) throw new Error(`unknown key version ${v}`);
  const d = createDecipheriv('aes-256-gcm', key, Buffer.from(ivB64, 'base64'));
  d.setAuthTag(Buffer.from(tagB64, 'base64'));
  return Buffer.concat([d.update(Buffer.from(ctB64, 'base64')), d.final()]);
}

function encryptNewest(plaintextBuf) {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', NEWEST_KEY, iv);
  const ct = Buffer.concat([c.update(plaintextBuf), c.final()]);
  return `${NEWEST}.${iv.toString('base64')}.${c.getAuthTag().toString('base64')}.${ct.toString('base64')}`;
}

// ── Database ─────────────────────────────────────────────────────────────
const appDir = join(root, 'VELTRUVIA Server', 'resources', 'app');
const sqlWasm = join(appDir, 'node_modules', 'sql.js', 'dist', 'sql-wasm.js');
if (!existsSync(sqlWasm)) {
  console.error('❌ sql.js not installed in the Server bundle — run npm install there first.');
  process.exit(2);
}
const initSqlJs = (await import(pathToFileURL(sqlWasm).href)).default;
const SQL = await initSqlJs({ locateFile: f => join(appDir, 'node_modules', 'sql.js', 'dist', f) });
const db = new SQL.Database(readFileSync(dbPath));

// Same table/column set verify-phi.mjs checks, plus the JSON stores.
const TARGETS = [
  ['users', 'name_enc', 'id'],
  ['users', 'meta_enc', 'id'],
  ['users', 'totp_enc', 'id'],
  ['audit_log', 'detail_enc', 'id'],
  ['kv_store', 'v_enc', 'k'],
  ['clinical_audit_log', 'detail_enc', 'id'],
];

let scanned = 0, alreadyNewest = 0, rotated = 0, failed = 0;

db.run('BEGIN');
try {
  for (const [table, col, pk] of TARGETS) {
    let rows;
    try {
      rows = db.exec(`SELECT ${pk} AS pk, ${col} AS blob FROM ${table} WHERE ${col} IS NOT NULL`);
    } catch {
      continue; // table absent in this build — not an error
    }
    if (!rows.length) continue;
    for (const r of rows[0].values) {
      const [id, blob] = r;
      if (!blob || !String(blob).includes('.')) continue;
      scanned++;
      const version = String(blob).slice(0, String(blob).indexOf('.'));
      if (version === NEWEST) { alreadyNewest++; continue; }
      try {
        const plaintext = decrypt(blob);            // old key
        const next = encryptNewest(plaintext);      // newest key
        const check = decrypt(next);                // prove the round-trip
        if (!check.equals(plaintext)) throw new Error('round-trip mismatch');
        if (APPLY) db.run(`UPDATE ${table} SET ${col} = ? WHERE ${pk} = ?`, [next, id]);
        rotated++;
      } catch (e) {
        failed++;
        console.error(`   ✗ ${table}.${col} row ${String(id).slice(0, 8)}… — ${e.message}`);
      }
    }
  }
  if (failed > 0) throw new Error(`${failed} blob(s) failed — rolling back, nothing changed`);
  db.run(APPLY ? 'COMMIT' : 'ROLLBACK');
} catch (e) {
  try { db.run('ROLLBACK'); } catch {}
  console.error('❌ ' + e.message);
  process.exit(1);
}

console.log(`${APPLY ? 'Re-encrypted' : 'DRY RUN — would re-encode'} PHI blobs to ${NEWEST}`);
console.log(`   scanned: ${scanned} · already on ${NEWEST}: ${alreadyNewest} · ${APPLY ? 'rewritten' : 'rotatable'}: ${rotated}`);
if (!APPLY && rotated > 0) console.log('   re-run with --apply to write, then `node scripts/verify-phi.mjs`.');

if (APPLY) {
  const { writeFileSync, renameSync } = await import('node:fs');
  const out = db.export();
  const tmp = `${dbPath}.reencrypt-${process.pid}`;
  writeFileSync(tmp, Buffer.from(out));
  renameSync(tmp, dbPath);
  console.log(`   wrote ${dbPath}`);
}
process.exit(0);
