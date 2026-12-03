// DPDP/GDPR erasure: the script must report before it deletes, remove only the
// named patient, leave the evidence (audit_log) alone, and write both a backup
// and a report it can be held to.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const SCRIPT = resolve('scripts/erase-subject.mjs');
const MRN = 'ABC123';
let dir, dbPath;

before(() => {
  dir = mkdtempSync(join(tmpdir(), 'erase-subject-'));
  dbPath = join(dir, 'clinic.db');
  const db = new DatabaseSync(dbPath);
  db.exec(`
    CREATE TABLE patient_allergies (id TEXT PRIMARY KEY, patient_mrn TEXT, drug_name TEXT);
    CREATE TABLE clinical_notes (id TEXT PRIMARY KEY, patient_mrn TEXT, note_type TEXT);
    CREATE TABLE patients (id TEXT PRIMARY KEY, mrn TEXT, name TEXT);
    CREATE TABLE kv_store (k TEXT PRIMARY KEY, v_enc TEXT);
    CREATE TABLE audit_log (id TEXT PRIMARY KEY, actor_id TEXT, actor_role TEXT, action TEXT,
      target_id TEXT, detail_enc TEXT, ip TEXT, created_at TEXT);
  `);
  const allergy = db.prepare('INSERT INTO patient_allergies VALUES (?,?,?)');
  allergy.run('a1', MRN, 'penicillin');
  allergy.run('a2', 'OTHER9', 'sulfa');
  const note = db.prepare('INSERT INTO clinical_notes VALUES (?,?,?)');
  note.run('n1', MRN, 'progress');
  note.run('n2', 'OTHER9', 'progress');
  const patient = db.prepare('INSERT INTO patients VALUES (?,?,?)');
  patient.run('p1', MRN, 'Test Patient');
  patient.run('p2', 'OTHER9', 'Other Patient');
  const kv = db.prepare('INSERT INTO kv_store VALUES (?,?)');
  kv.run(`pat_${MRN}`, 'enc-record');
  kv.run(`doc1::${MRN}`, 'enc-timeline');
  kv.run('pat_OTHER9', 'enc-other');
  const audit = db.prepare('INSERT INTO audit_log VALUES (?,?,?,?,?,?,?,?)');
  audit.run('x1', 'doc1', 'doctor', 'patient.read', MRN, null, null, new Date().toISOString());
  db.close();
});

after(() => { try { rmSync(dir, { recursive: true, force: true }); } catch {} });

const run = (args) => spawnSync('node', [SCRIPT, '--db', dbPath, ...args], { encoding: 'utf8' });
const count = (sql, ...p) => {
  const db = new DatabaseSync(dbPath, { readOnly: true });
  const row = db.prepare(sql).get(...p);
  db.close();
  return Number(Object.values(row)[0]);
};

test('a dry run reports the rows and changes nothing', () => {
  const r = run(['--mrn', MRN]);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /dry run/);
  assert.match(r.stdout, /patient_allergies/);
  assert.equal(count('SELECT COUNT(*) FROM patient_allergies WHERE patient_mrn = ?', MRN), 1);
});

test('--apply without a reason is refused', () => {
  const r = run(['--mrn', MRN, '--apply']);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /requires --reason/);
});

test('--apply erases the subject and keeps the evidence', () => {
  const reason = 'DPDP erasure request, ID verified';
  const r = run(['--mrn', MRN, '--apply', '--reason', reason]);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /deleted\s+\d+ row/);

  // The subject is gone from every table that named them, kv keys included.
  assert.equal(count('SELECT COUNT(*) FROM patient_allergies WHERE patient_mrn = ?', MRN), 0);
  assert.equal(count('SELECT COUNT(*) FROM clinical_notes WHERE patient_mrn = ?', MRN), 0);
  assert.equal(count('SELECT COUNT(*) FROM patients WHERE mrn = ?', MRN), 0);
  assert.equal(count("SELECT COUNT(*) FROM kv_store WHERE k LIKE ?", `%${MRN}`), 0);

  // Another patient is untouched.
  assert.equal(count('SELECT COUNT(*) FROM patient_allergies WHERE patient_mrn = ?', 'OTHER9'), 1);
  assert.equal(count("SELECT COUNT(*) FROM kv_store WHERE k = 'pat_OTHER9'"), 1);

  // Evidence survives, plus the erasure's own audit row.
  assert.equal(count("SELECT COUNT(*) FROM audit_log WHERE action = 'patient.read'"), 1);
  assert.equal(count("SELECT COUNT(*) FROM audit_log WHERE action = 'privacy.erase_subject'"), 1);

  // A backup was taken before the delete, and a report written.
  assert.ok(readdirSync(dir).some(f => f.startsWith('clinic.db.pre-erase-')), 'pre-erase backup missing');
  const reportDir = join(dir, 'erase-reports');
  const report = join(reportDir, readdirSync(reportDir)[0]);
  const parsed = JSON.parse(readFileSync(report, 'utf8'));
  assert.equal(parsed.subject, MRN);
  assert.equal(parsed.reason, reason);
  assert.ok(parsed.rowsDeleted >= 4, JSON.stringify(parsed));
  assert.ok(existsSync(parsed.backup));
});

test('running again on an absent subject changes nothing', () => {
  const r = run(['--mrn', MRN, '--apply', '--reason', 'second run']);
  assert.equal(r.status, 2, r.stdout + r.stderr);
  assert.match(r.stdout, /nothing matched/);
});
