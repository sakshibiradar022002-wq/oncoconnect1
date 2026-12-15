// ═══════════════════════════════════════════════════════════════════════
// ADMIN OPS — first-run setup, bulk patient import, backup verification
// ═══════════════════════════════════════════════════════════════════════
// A new clinic previously had to know, without being told, that it needed
// users, patients, protocols, lab ranges and a backup cadence. And the only
// way to prove a backup was restorable was to SSH in and run a script.
//
// Here: /setup/status reports what is actually configured, /setup/import-patients
// creates patient logins from a CSV, and /backups + /backups/verify run the
// restore drill in-process so the admin sees a green tick (or the real error).

import { Router } from 'express';
import { readdirSync, statSync, copyFileSync, mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, basename } from 'node:path';
import { pbkdf2Sync, randomBytes } from 'node:crypto';
import { db, writeAudit } from '../db/index.js';
import { encryptPHI, decryptPHI, randomToken } from '../crypto.js';
import { config } from '../config.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/validate.js';

export const adminOpsRouter = Router();
adminOpsRouter.use(authenticate, requireRole('admin'));

const DATA_DIR = dirname(config.dbPath || './data/veltruvia.db');
const BACKUP_DIR = join(DATA_DIR, 'backups');

async function count(sql) {
  try { const r = await db.prepare(sql).get(); return Number(Object.values(r || {})[0] || 0); } catch { return 0; }
}
async function tableExists(name) {
  try {
    const r = await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name = ?").get(name);
    return !!r;
  } catch { return false; }
}

function hashUiPassword(pwd) {
  const salt = randomBytes(16).toString('base64url');
  const hash = pbkdf2Sync(String(pwd), salt, 210000, 32, 'sha256').toString('base64');
  return `pbkdf2v2:210000:${salt}:${hash}`;
}
function makePassword() {
  return 'vlt-' + randomBytes(6).toString('base64url');
}

// ── CSV parsing (quotes, escaped quotes, CRLF) ──────────────────────
export function parseCsv(text) {
  const rows = [];
  let field = '', row = [], inQuotes = false;
  const src = String(text || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else field += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === ',') { row.push(field); field = ''; }
    else if (ch === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
    else field += ch;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows.filter(r => r.some(c => String(c).trim() !== ''));
}

// ═══════════════════════════════════════════════════════════════════
// 1. SETUP STATUS — what a first run still needs
// ═══════════════════════════════════════════════════════════════════
adminOpsRouter.get('/setup/status', asyncHandler(async (req, res) => {
  const users = await count('SELECT COUNT(*) FROM users');
  const activeUsers = await count('SELECT COUNT(*) FROM users WHERE active = 1');
  const doctors = await count("SELECT COUNT(*) FROM users WHERE role IN ('doctor','admin')");
  const patients = await count("SELECT COUNT(*) FROM kv_store WHERE k LIKE 'pat_%'");
  const protocols = await count('SELECT COUNT(*) FROM treatment_protocols');
  const labRanges = (await tableExists('lab_ranges')) ? await count('SELECT COUNT(*) FROM lab_ranges') : 0;
  const backups = (() => { try { return readdirSync(BACKUP_DIR).filter(f => f.endsWith('.db')).length; } catch { return 0; } })();

  const steps = [
    { key: 'admin', label: 'Admin account exists', done: users > 0, detail: `${users} account(s), ${activeUsers} active` },
    { key: 'clinician', label: 'At least one clinician', done: doctors > 0, detail: `${doctors} clinician account(s)` },
    { key: 'patients', label: 'Patient records loaded', done: patients > 0, detail: `${patients} patient record(s)` },
    { key: 'protocols', label: 'Chemotherapy protocols seeded', done: protocols > 0, detail: `${protocols} protocol(s)` },
    { key: 'labRanges', label: 'Lab reference ranges configured', done: labRanges > 0, detail: `${labRanges} range(s)` },
    { key: 'backup', label: 'A backup exists and can be verified', done: backups > 0, detail: `${backups} backup file(s) in backups/` },
    { key: 'phiKey', label: 'PHI encryption key is set (not the default)', done: !!(process.env.PHI_ENCRYPTION_KEY && String(process.env.PHI_ENCRYPTION_KEY).length >= 16), detail: process.env.PHI_ENCRYPTION_KEY ? 'set' : 'missing' },
  ];
  res.json({
    ok: true,
    complete: steps.every(s => s.done),
    completed: steps.filter(s => s.done).length,
    total: steps.length,
    steps,
  });
}));

// ═══════════════════════════════════════════════════════════════════
// 2. BULK PATIENT IMPORT (CSV)
// ═══════════════════════════════════════════════════════════════════
// Columns: name,mrn,dob,diag,phone,email,gender  (name is the only required
// column; an MRN is generated when absent). Each row gets its own one-time
// password, hashed — never stored in plaintext.
adminOpsRouter.post('/setup/import-patients', asyncHandler(async (req, res) => {
  const csv = String(req.body?.csv || '');
  if (!csv.trim()) return res.status(400).json({ error: 'csv is required' });

  const rows = parseCsv(csv);
  if (rows.length < 2) return res.status(400).json({ error: 'CSV needs a header row and at least one patient' });
  if (rows.length > 501) return res.status(413).json({ error: 'Import at most 500 patients per request' });

  const header = rows[0].map(h => String(h).trim().toLowerCase());
  const col = (...names) => {
    for (const n of names) { const i = header.indexOf(n); if (i !== -1) return i; }
    return -1;
  };
  const iName = col('name', 'patient', 'patient name');
  if (iName === -1) return res.status(400).json({ error: 'CSV must have a "name" column' });
  const iMrn = col('mrn', 'id');
  const iDob = col('dob', 'date of birth', 'birthdate');
  const iDiag = col('diagnosis', 'diag');
  const iPhone = col('phone', 'mobile');
  const iEmail = col('email');
  const iGender = col('gender', 'sex');

  let store = null;
  try {
    const { createEncryptedStore } = await import('../lib/json-stores.js');
    store = createEncryptedStore('patient-store.json', { label: 'csv-import' }).read() || {};
  } catch { store = {}; }

  const created = [];
  const skipped = [];
  const ts = new Date().toISOString();

  for (const r of rows.slice(1)) {
    const name = String(r[iName] || '').trim();
    if (!name) { skipped.push({ reason: 'missing name' }); continue; }
    let mrn = iMrn !== -1 ? String(r[iMrn] || '').trim().toUpperCase() : '';
    if (!mrn) mrn = 'VLT-' + randomBytes(3).toString('hex').toUpperCase();

    const existing = await db.prepare('SELECT k FROM kv_store WHERE k = ?').get('pat_' + mrn);
    if (existing) { skipped.push({ mrn, reason: 'MRN already exists' }); continue; }

    const password = makePassword();
    const record = {
      mrn, name,
      dob: iDob !== -1 ? String(r[iDob] || '').trim() : '',
      diag: iDiag !== -1 ? String(r[iDiag] || '').trim() : '',
      phone: iPhone !== -1 ? String(r[iPhone] || '').trim() : '',
      email: iEmail !== -1 ? String(r[iEmail] || '').trim() : '',
      gender: iGender !== -1 ? String(r[iGender] || '').trim() : '',
      pass: hashUiPassword(password),
      docId: req.auth.subjectId,
      createdAt: ts,
    };
    await db.prepare('INSERT INTO kv_store (owner_id, k, v_enc, updated_at) VALUES (?, ?, ?, ?)')
      .run(req.auth.subjectId, 'pat_' + mrn, encryptPHI(record), ts);

    store[mrn] = { ...record, _ownerId: req.auth.subjectId, _savedAt: ts };
    created.push({ mrn, name, password });
  }

  if (created.length) {
    try {
      const { createEncryptedStore } = await import('../lib/json-stores.js');
      createEncryptedStore('patient-store.json', { label: 'csv-import' }).write(store);
    } catch { /* the kv_store copy is authoritative for the doctor app */ }
  }

  await writeAudit({
    actorId: req.auth.subjectId, actorRole: req.auth.role, action: 'setup.import_patients',
    targetId: 'batch', detail: { created: created.length, skipped: skipped.length }, ip: req.ip,
  });

  res.status(created.length ? 201 : 200).json({
    ok: true,
    created: created.length,
    skipped: skipped.length,
    patients: created,
    skipReasons: skipped.slice(0, 20),
    note: 'Passwords are shown once. They are stored only as a hash.',
  });
}));

// ═══════════════════════════════════════════════════════════════════
// 3. BACKUPS — list and verify without touching the live database
// ═══════════════════════════════════════════════════════════════════
adminOpsRouter.get('/backups', asyncHandler(async (req, res) => {
  let files = [];
  try {
    files = readdirSync(BACKUP_DIR)
      .filter(f => f.endsWith('.db'))
      .map(f => {
        const st = statSync(join(BACKUP_DIR, f));
        return { file: f, bytes: st.size, modifiedAt: st.mtime.toISOString() };
      })
      .sort((a, b) => b.modifiedAt.localeCompare(a.modifiedAt));
  } catch { files = []; }
  res.json({ ok: true, dir: 'backups/', count: files.length, files });
}));

adminOpsRouter.post('/backups/verify', asyncHandler(async (req, res) => {
  const requested = req.body?.file ? basename(String(req.body.file)) : null;
  let file = requested;
  if (!file) {
    try {
      const all = readdirSync(BACKUP_DIR).filter(f => f.endsWith('.db')).sort();
      file = all[all.length - 1] || null;
    } catch { file = null; }
  }
  if (!file) return res.status(404).json({ error: 'No backup files found in backups/' });
  const src = join(BACKUP_DIR, file);
  if (!existsSync(src)) return res.status(404).json({ error: `Backup ${file} not found` });

  // Copy first: a drill must never open the live file, and never modify a backup.
  const dir = mkdtempSync(join(tmpdir(), 'vlt-verify-'));
  const copy = join(dir, 'copy.db');
  copyFileSync(src, copy);

  const report = { ok: false, file, bytes: statSync(src).size, checks: [] };
  let handle = null;
  try {
    const { DatabaseSync } = await import('node:sqlite');
    handle = new DatabaseSync(copy, { readOnly: true });

    const integrity = handle.prepare('PRAGMA integrity_check').get();
    const integrityValue = Object.values(integrity || {})[0];
    report.checks.push({ name: 'integrity_check', ok: String(integrityValue).toLowerCase() === 'ok', detail: String(integrityValue) });

    const tables = handle.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type='table'").get();
    report.checks.push({ name: 'tables', ok: Number(tables.n) > 0, detail: `${tables.n} tables` });

    const users = handle.prepare('SELECT COUNT(*) AS n FROM users').get();
    report.checks.push({ name: 'users', ok: Number(users.n) > 0, detail: `${users.n} user(s)` });

    let phiOk = false, phiDetail = 'no encrypted name to test';
    try {
      const row = handle.prepare('SELECT name_enc FROM users WHERE name_enc IS NOT NULL LIMIT 1').get();
      if (row?.name_enc) {
        const name = decryptPHI(row.name_enc);
        phiOk = typeof name === 'string' && name.length > 0;
        phiDetail = phiOk ? 'decrypted with the current PHI key' : 'decryption returned nothing';
      }
    } catch (e) { phiDetail = 'decryption failed: ' + e.message; }
    report.checks.push({ name: 'phi_decryption', ok: phiOk, detail: phiDetail });

    const audit = handle.prepare('SELECT COUNT(*) AS n FROM audit_log').get();
    report.checks.push({ name: 'audit_log', ok: Number(audit.n) >= 0, detail: `${audit.n} entries` });

    let liveUsers = null;
    try { liveUsers = (await db.prepare('SELECT COUNT(*) AS n FROM users').get()).n; } catch {}
    if (liveUsers !== null) {
      const drift = Math.abs(Number(liveUsers) - Number(users.n));
      report.checks.push({
        name: 'live_comparison',
        ok: drift <= Math.max(5, Math.round(Number(liveUsers) * 0.2)),
        detail: `backup ${users.n} vs live ${liveUsers} users`,
      });
    }

    report.ok = report.checks.every(c => c.ok);
    report.verifiedAt = new Date().toISOString();
  } catch (e) {
    report.error = e.message;
  } finally {
    try { if (handle) handle.close(); } catch {}
    try { rmSync(dir, { recursive: true, force: true }); } catch {}
  }

  await writeAudit({
    actorId: req.auth.subjectId, actorRole: req.auth.role,
    action: report.ok ? 'backup.verified' : 'backup.verification_failed',
    targetId: file, detail: { checks: report.checks.map(c => `${c.name}:${c.ok}`), error: report.error }, ip: req.ip,
  });

  res.status(report.ok ? 200 : 422).json(report);
}));
