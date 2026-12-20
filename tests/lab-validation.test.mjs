// Lab validation and results visibility: physiological range checks, unit
// checks, critical value alerts on free-text lab uploads, patient delivery,
// and isolation from other patients and from public/teaching images.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { rmSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import net from 'node:net';
import {
  validateLabResult, validateLabSubmission, parseLabResultText, criticalResultsFromSubmission,
} from '../VELTRUVIA Server/resources/app/src/validators/labResults.js';

const APP = resolve('VELTRUVIA Server/resources/app');
const PORT = 3136;
const base = `http://localhost:${PORT}`;
const tmpDir = join(APP, 'lab-validation-tmp');
const DOC_PASSWORD = 'testdoc123';
const MRN = '12345';

// Clean and start the server before any test is declared.
try { rmSync(tmpDir, { recursive: true, force: true }); } catch {}
mkdirSync(tmpDir, { recursive: true });

await new Promise((res, rej) => {
  const probe = net.createServer();
  probe.once('error', () => rej(new Error(`Port ${PORT} in use`)));
  probe.listen(PORT, '127.0.0.1', () => probe.close(res));
});

const server = spawn('node', ['src/server.js'], {
  cwd: APP,
  env: {
    ...process.env,
    JWT_SECRET: 'lab-validation-secret',
    PHI_ENCRYPTION_KEY: 'test-phi-key-32-bytes-long-here',
    DB_PATH: join(tmpDir, 'test.db'),
    PORT: String(PORT),
    NODE_ENV: 'test',
    VELTRUVIA_DEMO: 'true',
    VELTRUVIA_DEMO_PASSWORD: DOC_PASSWORD,
    GMAIL_USER: '', GMAIL_APP_PASSWORD: '', RESEND_API_KEY: '',
    SMTP_HOST: '', SMTP_USER: '', SMTP_PASS: '',
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let out = '';
server.stdout.on('data', (d) => { out += d; });
server.stderr.on('data', (d) => { out += d; });

test.after(() => {
  server.kill('SIGKILL');
  setTimeout(() => {
    try { rmSync(tmpDir, { recursive: true, force: true }); } catch {}
    process.exit(0);
  }, 300);
});

const cookieOf = (sc) => (sc || '').split(',').map((c) => c.trim().split(';')[0]).join('; ');
async function call(method, path, body = null, cookie = '') {
  const opts = { method, headers: { 'Content-Type': 'application/json' } };
  if (cookie) opts.headers.Cookie = cookie;
  if (body) opts.body = JSON.stringify(body);
  const r = await fetch(base + path, opts);
  let data; try { data = await r.json(); } catch { data = null; }
  return { status: r.status, data, setCookie: r.headers.get('set-cookie') || '' };
}

let doctorCookie = '';
let labCookie = '';
let patientCookie = '';

before(async () => {
  for (let i = 0; i < 60; i++) {
    try { const r = await fetch(`${base}/health`); if (r.ok) break; } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  const d = await call('POST', '/api/auth/login', { email: 'test@example.com', password: DOC_PASSWORD });
  assert.equal(d.status, 200, JSON.stringify(d.data));
  doctorCookie = cookieOf(d.setCookie);

  // Create a lab account under the doctor's keyspace.
  const push = await call('PUT', '/api/sync', {
    changes: {
      lab_DOC1_LAB1: { name: 'Test Lab', username: 'labuser', password: 'labpass123', labId: 'LAB1', docId: 'DOC1' },
    },
  }, doctorCookie);
  assert.equal(push.status, 200, JSON.stringify(push.data));
  const ll = await call('POST', '/api/sync/lab-login', { username: 'labuser', password: 'labpass123' });
  assert.equal(ll.status, 200, JSON.stringify(ll.data));
  labCookie = cookieOf(ll.setCookie);

  const p = await call('POST', '/api/sync/patient-login', { mrn: MRN, password: 'testpat123' });
  assert.equal(p.status, 200, JSON.stringify(p.data));
  patientCookie = cookieOf(p.setCookie);
});

// ── Unit tests ───────────────────────────────────────────────────────
test('validator: out-of-range value is rejected', () => {
  const r = validateLabResult('potassium', 99, 'mEq/L');
  assert.equal(r.valid, false);
  assert.match(r.error, /physiological range/);
});

test('validator: critical low/high is flagged with the right unit', () => {
  const hi = validateLabResult('Potassium', 7.5, 'mEq/L');
  assert.equal(hi.valid, true);
  assert.match(hi.warning, /CRITICAL HIGH/);
  const lo = validateLabResult('Hemoglobin', 5.2, 'g/dL');
  assert.match(lo.warning, /CRITICAL LOW/);
});

test('validator: wrong unit produces a UNIT MISMATCH warning', () => {
  const bad = validateLabResult('Hemoglobin', 12, 'mg/dL');
  assert.equal(bad.valid, true);
  assert.match(bad.warning, /UNIT MISMATCH/);
  const alias = validateLabResult('WBC', 5.2, 'x10^9/L');
  assert.equal(alias.warning, null, 'x10^9/L is accepted as ×10³/µL');
});

test('validator: free-text results are parsed and validated', () => {
  const parsed = parseLabResultText('WBC: 5.2 x10^9/L (Normal), Hemoglobin: 9.1 g/dL; Potassium 7.5 mEq/L');
  assert.equal(parsed.length, 3);
  assert.equal(parsed[0].test, 'WBC');
  assert.equal(parsed[0].value, 5.2);
  assert.equal(parsed[2].test, 'Potassium');
  assert.equal(parsed[2].unit, 'mEq/L');

  const bad = validateLabSubmission({ results: 'Hemoglobin: 99 g/dL' });
  assert.equal(bad.valid, false, 'impossible value in text results is rejected');

  const crit = validateLabSubmission({ results: 'Potassium: 7.5 mEq/L' });
  assert.equal(crit.valid, true);
  assert.ok(crit.warnings.some(w => /CRITICAL HIGH/.test(w)));
  assert.equal(criticalResultsFromSubmission({ results: 'Potassium: 7.5 mEq/L' }).length, 1);
});

// ── API tests ────────────────────────────────────────────────────────
test('lab upload with an impossible value is rejected (400)', async () => {
  const subs = [{
    labId: 'LAB1', mrn: MRN, test: 'Potassium', date: '2026-12-20',
    results: 'Potassium: 20 mEq/L', notes: '', submittedAt: Date.now(),
  }];
  const r = await call('PUT', '/api/sync/lab', {
    changes: { lab_subs_DOC1: subs },
  }, labCookie);
  assert.equal(r.status, 400, JSON.stringify(r.data));
  assert.match(JSON.stringify(r.data), /physiological range/);
});

test('lab upload with a critical free-text result warns and reaches the patient', async () => {
  const submittedAt = Date.now();
  const subs = [{
    labId: 'LAB1', labName: 'Test Lab', mrn: MRN, test: 'Electrolytes', date: '2026-12-20',
    results: 'Potassium: 7.5 mEq/L, Sodium: 140 mmol/L', notes: 'repeat sample', submittedAt,
  }];
  const r = await call('PUT', '/api/sync/lab', {
    changes: { lab_subs_DOC1: subs },
  }, labCookie);
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.ok((r.data.warnings || []).some(w => /CRITICAL HIGH/.test(w)), 'critical warning returned: ' + JSON.stringify(r.data));
  assert.ok((r.data.warnings || []).some(w => /Potassium/.test(w)));

  const pat = await call('GET', '/api/sync/patient', null, patientCookie);
  assert.equal(pat.status, 200);
  const key = pat.data.keys['lab_subs_' + MRN];
  assert.ok(key, 'patient receives lab_subs_<mrn>');
  const report = (key.v || []).find(x => x.submittedAt === submittedAt);
  assert.ok(report, 'uploaded report delivered to the patient chart');
  assert.match(report.results, /7\.5/);
});

test('patient keys contain only their own results, never other charts or image keys', async () => {
  const pat = await call('GET', '/api/sync/patient', null, patientCookie);
  const keys = Object.keys(pat.data.keys || {});
  for (const k of keys) {
    assert.ok(!k.startsWith('img_'), 'no image metadata key: ' + k);
    assert.ok(k !== 'reflib_ids', 'no reference library key');
    if (k.startsWith('lab_subs_')) assert.equal(k, 'lab_subs_' + MRN, 'only own lab results');
  }
  // A patient push cannot add another patient's keyspace entry.
  const push = await call('PUT', '/api/sync/patient', {
    changes: { lab_subs_99999: [{ test: 'Fake', results: 'Potassium: 4.0 mEq/L', submittedAt: 1 }] },
  }, patientCookie);
  assert.equal(push.status, 200);
  const after = await call('GET', '/api/sync/patient', null, patientCookie);
  assert.ok(!('lab_subs_99999' in (after.data.keys || {})), 'foreign key was ignored');
});

test('patient session cannot reach imaging or the reference library', async () => {
  const gal = await call('GET', `/api/images?mrn=${MRN}`, null, patientCookie);
  assert.equal(gal.status, 403, 'gallery is doctor-only');
  const lib = await call('GET', '/api/images/library', null, patientCookie);
  assert.equal(lib.status, 403, 'public/teaching library is doctor-only');
});
