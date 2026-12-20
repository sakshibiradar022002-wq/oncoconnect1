// Prescription safety on every path: new Rx, edit, refill/re-activate and the
// structured e-prescribe route. Also checks that a doctor cannot list or
// cancel another doctor's prescriptions.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { rmSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import net from 'node:net';

const APP = resolve('VELTRUVIA Server/resources/app');
const PORT = 3135;
const base = `http://localhost:${PORT}`;
const tmpDir = join(APP, 'rx-safety-tmp');
const DOC_PASSWORD = 'testdoc123';
const MRN = '12345';

rmSync(tmpDir, { recursive: true, force: true });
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
    JWT_SECRET: 'rx-safety-secret',
    PHI_ENCRYPTION_KEY: 'test-phi-key-32-bytes-long-here',
    DB_PATH: join(tmpDir, 'test.db'),
    PORT: String(PORT),
    NODE_ENV: 'test',
    VELTRUVIA_DEMO: 'true',
    VELTRUVIA_DEMO_PASSWORD: DOC_PASSWORD,
    ELECTRON_RUN: '1',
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
  try { rmSync(tmpDir, { recursive: true, force: true }); } catch {}
  setImmediate(() => process.exit(0));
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
let patientCookie = '';
let doctor2Cookie = '';
let tmzRxId = '';
let valproateRxId = '';

before(async () => {
  for (let i = 0; i < 60; i++) {
    try { const r = await fetch(`${base}/health`); if (r.ok) break; } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  const d = await call('POST', '/api/auth/login', { email: 'test@example.com', password: DOC_PASSWORD });
  assert.equal(d.status, 200, JSON.stringify(d.data));
  doctorCookie = cookieOf(d.setCookie);
  const p = await call('POST', '/api/sync/patient-login', { mrn: MRN, password: 'testpat123' });
  assert.equal(p.status, 200, JSON.stringify(p.data));
  patientCookie = cookieOf(p.setCookie);

  const email = `dr2-${Date.now()}@test.local`;
  const reg = await call('POST', '/api/auth/register', {
    name: 'Second Doctor', email, password: 'Str0ngPassw0rd!x', specialty: 'Oncology',
    institution: 'Test', emailVerificationToken: 'electron-bypass',
  });
  assert.ok([200, 201].includes(reg.status), JSON.stringify(reg.data));
  const list = await call('GET', '/api/admin/users', null, doctorCookie);
  const u = (list.data?.users || []).find((x) => x.email === email);
  const approve = await call('POST', `/api/admin/users/${u.id}/active`, { active: true }, doctorCookie);
  assert.equal(approve.status, 200);
  const login = await call('POST', '/api/auth/login', { email, password: 'Str0ngPassw0rd!x' });
  assert.equal(login.status, 200);
  doctor2Cookie = cookieOf(login.setCookie);

  const al = await call('POST', '/api/cds/allergies', {
    mrn: MRN, drugName: 'Temozolomide', reaction: 'rash', severity: 'severe',
  }, doctorCookie);
  assert.equal(al.status, 201, JSON.stringify(al.data));
});

test('new Rx returns the allergy warning (case-insensitive match)', async () => {
  const r = await call('POST', '/api/rx', {
    patientMrn: MRN, medication: 'Temozolomide 100 mg', dosage: '200 mg', frequency: 'once daily',
  }, doctorCookie);
  assert.equal(r.status, 201, JSON.stringify(r.data));
  tmzRxId = r.data.prescription.id;
  const w = r.data.warnings || [];
  assert.ok(w.some(x => x.type === 'allergy' && /temozolomide/i.test(x.message)), 'allergy warning: ' + JSON.stringify(w));
});

test('new Rx returns the interaction warning against another active drug', async () => {
  const v = await call('POST', '/api/rx', {
    patientMrn: MRN, medication: 'Valproic acid 500 mg', dosage: '500 mg', frequency: 'twice daily',
  }, doctorCookie);
  assert.equal(v.status, 201, JSON.stringify(v.data));
  valproateRxId = v.data.prescription.id;

  const r = await call('POST', '/api/rx', {
    patientMrn: MRN, medication: 'Temozolomide 100 mg', dosage: '150 mg', frequency: 'once daily',
  }, doctorCookie);
  assert.equal(r.status, 201, JSON.stringify(r.data));
  const w = r.data.warnings || [];
  assert.ok(w.some(x => x.type === 'allergy'), 'allergy warning present');
  assert.ok(w.some(x => x.type === 'interaction' && /valproic/i.test(x.message)), 'interaction warning: ' + JSON.stringify(w));
});

test('editing an Rx re-runs the safety checks', async () => {
  const r = await call('PATCH', '/api/rx', {
    prescriptionId: tmzRxId, dosage: '250 mg', frequency: 'once daily',
  }, doctorCookie);
  assert.equal(r.status, 200, JSON.stringify(r.data));
  const w = r.data.warnings || [];
  assert.ok(w.some(x => x.type === 'allergy'), 'allergy warning on edit: ' + JSON.stringify(w));
  assert.ok(w.some(x => x.type === 'interaction'), 'interaction warning on edit');
});

test('refill request then re-activation returns warnings again', async () => {
  const my = await call('GET', '/api/rx/my', null, patientCookie);
  assert.equal(my.status, 200);
  const rx = (my.data.prescriptions || []).find(x => x.id === tmzRxId);
  assert.ok(rx, 'patient sees the prescription');
  const req = await call('POST', '/api/rx/refill-request', { prescriptionId: tmzRxId }, patientCookie);
  assert.equal(req.status, 200, JSON.stringify(req.data));
  const act = await call('PATCH', '/api/rx', { prescriptionId: tmzRxId, status: 'active' }, doctorCookie);
  assert.equal(act.status, 200, JSON.stringify(act.data));
  const w = act.data.warnings || [];
  assert.ok(w.some(x => x.type === 'interaction'), 'refill approval returns interaction warning: ' + JSON.stringify(w));
});

test('the structured e-prescribe route also returns allergy/interaction warnings', async () => {
  const r = await call('POST', '/api/eprescribe/prescriptions', {
    patientMrn: MRN, medication: 'Temozolomide 100 mg', dosage: '150 mg', frequency: 'once daily',
    quantity: 30, daysSupply: 30, refills: 0,
  }, doctorCookie);
  assert.equal(r.status, 201, JSON.stringify(r.data));
  const w = r.data.warnings || [];
  assert.ok(w.some(x => x.type === 'allergy'), 'allergy warning in e-prescribe: ' + JSON.stringify(w));
  assert.ok(w.some(x => x.type === 'interaction'), 'interaction warning in e-prescribe: ' + JSON.stringify(w));
});

test('another doctor cannot list or cancel this doctor\'s prescriptions', async () => {
  const list1 = await call('GET', `/api/rx/patient/${MRN}`, null, doctorCookie);
  assert.equal(list1.status, 200);
  assert.ok(list1.data.prescriptions.some(x => x.id === tmzRxId));

  const list2 = await call('GET', `/api/eprescribe/prescriptions/${MRN}`, null, doctor2Cookie);
  assert.equal(list2.status, 200, JSON.stringify(list2.data));
  assert.equal((list2.data.prescriptions || []).length, 0, 'other doctor sees none of them');

  const cancel2 = await call('POST', `/api/eprescribe/prescriptions/${valproateRxId}/cancel`, {}, doctor2Cookie);
  assert.equal(cancel2.status, 404, 'other doctor cannot cancel it');

  const still = await call('GET', `/api/rx/patient/${MRN}?status=active`, null, doctorCookie);
  assert.ok(still.data.prescriptions.some(x => x.id === valproateRxId), 'prescription still active');

  const pat = await call('GET', `/api/eprescribe/prescriptions/${MRN}`, null, patientCookie);
  assert.equal(pat.status, 403, 'patient session cannot list another route\'s prescriptions');
});
