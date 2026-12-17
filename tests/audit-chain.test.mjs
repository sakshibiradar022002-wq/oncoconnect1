// audit-chain.mjs — gap detection and reconcile. Uses a throwaway DB and
// chain file built with sql.js so no real data is touched.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';

const ROOT = new URL('..', import.meta.url).pathname;
const SQL_WASM = join(ROOT, 'VELTRUVIA Server/resources/app/node_modules/sql.js/dist/sql-wasm.js');
const initSqlJs = (await import(pathToFileURL(SQL_WASM).href)).default;
const hashBlock = b => createHash('sha256').update(`${b.index}${b.timestamp}${JSON.stringify(b.data)}${b.previousHash}`).digest('hex');

const dir = mkdtempSync(join(tmpdir(), 'veltruvia-chain-'));

async function makeDb(file, n) {
  const SQL = await initSqlJs({ locateFile: f => join(ROOT, 'VELTRUVIA Server/resources/app/node_modules/sql.js/dist', f) });
  const db = new SQL.Database();
  db.run('CREATE TABLE audit_log (id TEXT, actor_id TEXT, actor_role TEXT, action TEXT, target_id TEXT, detail_enc TEXT, ip TEXT, created_at TEXT)');
  for (let i = 0; i < n; i++) {
    db.run('INSERT INTO audit_log VALUES (?,?,?,?,?,?,?,?)',
      [`a${i}`, 'u1', 'doctor', 'patient.view', 'MRN1', null, null, `2026-12-16T10:0${i}:00.000Z`]);
  }
  writeFileSync(file, Buffer.from(db.export()));
  db.close();
}
function writeChain(file, blocks) {
  const chain = [{ index: 0, timestamp: '2026-12-16T09:00:00.000Z', data: { type: 'genesis' }, previousHash: '0'.repeat(64) }];
  chain[0].hash = hashBlock(chain[0]);
  for (const t of blocks) {
    const b = { index: chain.length, timestamp: t, data: { type: 'audit', action: 'patient.view' }, previousHash: chain[chain.length - 1].hash };
    b.hash = hashBlock(b);
    chain.push(b);
  }
  writeFileSync(file, JSON.stringify({ chain }, null, 2));
}
function run(args) {
  return spawnSync(process.execPath, [join(ROOT, 'scripts/audit-chain.mjs'), ...args], { encoding: 'utf8' });
}

const dbFile = join(dir, 'v.db');
const chainFile = join(dir, 'chain.json');
await makeDb(dbFile, 4);
writeChain(chainFile, ['2026-12-16T09:01:00.000Z', '2026-12-16T09:02:00.000Z']);

test('check mode reports a gap and exits 1', () => {
  const r = run(['--db', dbFile, '--chain', chainFile, '--json']);
  assert.equal(r.status, 1);
  const j = JSON.parse(r.stdout);
  assert.equal(j.status, 'gap');
  assert.equal(j.auditRows, 4);
  assert.equal(j.entryCount, 2);
  assert.equal(j.gap, 2);
});

test('reconcile archives the old chain, rebuilds from audit_log, and then check passes', () => {
  const r = run(['--db', dbFile, '--chain', chainFile, '--reconcile']);
  assert.equal(r.status, 0, r.stderr + r.stdout);
  const rebuilt = JSON.parse(readFileSync(chainFile, 'utf8')).chain;
  assert.equal(rebuilt.length, 5, 'genesis + 4 audit rows');
  assert.equal(rebuilt[0].data.previousChainLength, 3);
  assert.ok(rebuilt.slice(1).every(b => b.data.recovered === true));
  const archives = spawnSync('bash', ['-c', `ls "${dir}"/chain.json.gap-*`], { encoding: 'utf8' });
  assert.equal(archives.status, 0, 'old chain is archived, not deleted');
  const after = run(['--db', dbFile, '--chain', chainFile, '--json']);
  assert.equal(after.status, 0);
  assert.equal(JSON.parse(after.stdout).status, 'ok');
});

test('a tampered chain is reported invalid, not gap', () => {
  const bad = JSON.parse(readFileSync(chainFile, 'utf8'));
  bad.chain[2].data.action = 'tampered';
  writeFileSync(chainFile, JSON.stringify(bad));
  const r = run(['--db', dbFile, '--chain', chainFile, '--json']);
  assert.equal(r.status, 1);
  assert.equal(JSON.parse(r.stdout).status, 'invalid');
});

test.after(() => rmSync(dir, { recursive: true, force: true }));
