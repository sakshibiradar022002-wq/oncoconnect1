// Patient password-change flow (rebuild P0.1 Step 3): doctor request → OTP →
// patient approves → single-use reset token → patient sets own password.
// Also proves no password or reset token is stored in the clear.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { rmSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import net from 'node:net';

const APP = resolve('VELTRUVIA Server/resources/app');
const PORT = 3125;
const base = `http://localhost:${PORT}`;
const tmpDir = join(APP, 'password-reset-tmp');
const dbPath = join(tmpDir, 'test.db');
const DOC_PASSWORD = 'testdoc123';
const PAT_MRN = '12345';
const PAT_OLD = 'testpat123';
const PAT_NEW = 'NewPassw0rd!23';

rmSync(tmpDir, { recursive: true, force: true });
mkdirSync(tmpDir, { recursive: true });

await new Promise((res, rej) => {
  const probe = net.createServer();
  probe.once('error', () => rej(new Error(`Port ${PORT} in use — kill the stale process first`)));
  probe.listen(PORT, '127.0.0.1', () => probe.close(res));
});

const server = spawn('node', ['src/server.js'], {
  cwd: APP,
  env: {
    ...process.env,
    JWT_SECRET: 'password-reset-secret',
    PHI_ENCRYPTION_KEY: 'test-phi-key-32-bytes-long-here',
    DB_PATH: dbPath,
    PORT: String(PORT),
    NODE_ENV: 'test',
    VELTRUVIA_DEMO: 'true',
    VELTRUVIA_DEMO_PASSWORD: DOC_PASSWORD,
    ELECTRON_RUN: '1', // lets the test create a second doctor without an email code
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let out = '';
server.stdout.on('data', (d) => { out += d; });
server.stderr.on('data', (d) => { out += d; });

async function waitReady() {
  for (let i = 0; i < 60; i++) {
    try {
      const c = new AbortController();
      const t = setTimeout(() => c.abort(), 1500);
      const r = await fetch(`${base}/health`, { signal: c.signal });
      clearTimeout(t);
      if (r.ok) return true;
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  return false;
}

const cookieOf = (sc) => (sc || '').split(',').map((c) => c.trim().split(';')[0]).join('; ');

async function call(method, path, body = null, cookie = '') {
  const opts = { method, headers: { 'Content-Type': 'application/json' } };
  if (cookie) opts.headers.Cookie = cookie;
  if (body) opts.body = JSON.stringify(body);
  const r = await fetch(base + path, opts);
  let data; try { data = await r.json(); } catch { data = null; }
  return { status: r.status, data, setCookie: r.headers.get('set-cookie') || '' };
}

/** Direct DB access to read what the server stored and to age rows. */
function sql(text, ...params) {
  const h = new DatabaseSync(dbPath);
  try {
    h.exec('PRAGMA busy_timeout = 3000');
    // The server runs on sql.js (an in-memory copy of this file). Switch this
    // side to rollback journal so the change lands in the main file, which
    // the server reloads on its next read.
    h.exec('PRAGMA journal_mode = DELETE');
    const st = h.prepare(text);
    if (/^\s*select/i.test(text)) return st.all(...params);
    return st.run(...params);
  } finally {
    h.close();
  }
}

/** Wait for the server's periodic snapshot to include this row on disk. */
async function waitForRow(id) {
  for (let i = 0; i < 80; i++) {
    try {
      if (sql('SELECT id FROM password_change_requests WHERE id = ?', id).length) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error('request row was not flushed to disk in time');
}

/** Wait so the server sees an external DB edit (mtime check needs >100 ms). */
const settleDb = () => new Promise((r) => setTimeout(r, 250));

let doctorCookie = '';
let patientCookie = '';
let doctor2Cookie = '';

async function patientLogin(password) {
  return call('POST', '/api/sync/patient-login', { mrn: PAT_MRN, password });
}

before(async () => {
  const ready = await waitReady();
  if (!ready) {
    console.error('SERVER FAILED TO START:\n' + out.slice(-2000));
    server.kill();
    process.exit(1);
  }
  const d = await call('POST', '/api/auth/login', { email: 'test@example.com', password: DOC_PASSWORD });
  assert.equal(d.status, 200, 'doctor login: ' + JSON.stringify(d.data));
  doctorCookie = cookieOf(d.setCookie);
  const p = await patientLogin(PAT_OLD);
  assert.equal(p.status, 200, 'demo patient login: ' + JSON.stringify(p.data));
  patientCookie = cookieOf(p.setCookie);
});

after(() => {
  server.kill('SIGKILL');
  try { rmSync(tmpDir, { recursive: true, force: true }); } catch {}
  setImmediate(() => process.exit(0));
});

let requestId = '';
let otp = '';
let resetToken = '';

test('password-change request requires a doctor session', async () => {
  const anon = await call('POST', '/api/sync/password-change-request', { mrn: PAT_MRN });
  assert.equal(anon.status, 401);
  const pat = await call('POST', '/api/sync/password-change-request', { mrn: PAT_MRN }, patientCookie);
  assert.equal(pat.status, 403);
});

test('doctor requests a change: 6-digit OTP returned, no password generated', async () => {
  const r = await call('POST', '/api/sync/password-change-request', { mrn: PAT_MRN }, doctorCookie);
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.match(String(r.data.otp), /^\d{6}$/, 'OTP is 6 digits');
  assert.equal(r.data.delivery, 'doctor', 'falls back to doctor delivery in test env');
  assert.ok(!('newPassword' in r.data) && !('password' in r.data), 'no password returned');
  otp = r.data.otp;
  const list = await call('GET', '/api/sync/password-change-pending', null, doctorCookie);
  const row = (list.data?.requests || []).find((x) => x.mrn === PAT_MRN && x.status === 'pending');
  assert.ok(row, 'pending request listed');
  assert.ok(!('otp' in row) && !('otp_hash' in row), 'OTP is not exposed in the list');
  requestId = row.id;
});

test('patient sees the pending request and the doctor name', async () => {
  const r = await call('GET', '/api/sync/patient/password-change-pending', null, patientCookie);
  assert.equal(r.status, 200, JSON.stringify(r.data));
  const row = (r.data?.requests || []).find((x) => x.id === requestId);
  assert.ok(row, 'request is visible to the patient');
  assert.ok(row.doctorName && typeof row.doctorName === 'string', 'doctor name shown');
  assert.ok(!('otp' in row) && !('otp_hash' in row), 'no OTP fields sent to patient');
});

test('wrong or malformed OTP is rejected and the request stays pending', async () => {
  const wrong = otp === '000000' ? '111111' : '000000';
  const bad = await call('POST', '/api/sync/patient/password-change-approve', { requestId, otp: wrong }, patientCookie);
  assert.equal(bad.status, 401, JSON.stringify(bad.data));
  const short = await call('POST', '/api/sync/patient/password-change-approve', { requestId, otp: '123' }, patientCookie);
  assert.equal(short.status, 400, 'schema rejects non-6-digit code');
  const r = await call('GET', '/api/sync/patient/password-change-pending', null, patientCookie);
  assert.ok((r.data?.requests || []).some((x) => x.id === requestId), 'still pending after a bad code');
});

test('another doctor cannot retrieve, cancel, or request for this patient', async () => {
  const email = `dr2-${Date.now()}@test.local`;
  const reg = await call('POST', '/api/auth/register', {
    name: 'Second Doctor', email, password: 'Str0ngPassw0rd!x', specialty: 'Oncology', institution: 'Test',
    emailVerificationToken: 'electron-bypass',
  });
  assert.ok([200, 201].includes(reg.status), 'register second doctor: ' + JSON.stringify(reg.data));
  const list = await call('GET', '/api/admin/users', null, doctorCookie);
  const u = (list.data?.users || []).find((x) => x.email === email);
  assert.ok(u, 'second doctor listed for admin');
  const approve = await call('POST', `/api/admin/users/${u.id}/active`, { active: true }, doctorCookie);
  assert.equal(approve.status, 200, JSON.stringify(approve.data));
  const login = await call('POST', '/api/auth/login', { email, password: 'Str0ngPassw0rd!x' });
  assert.equal(login.status, 200, 'second doctor login: ' + JSON.stringify(login.data));
  doctor2Cookie = cookieOf(login.setCookie);

  const ret = await call('POST', '/api/sync/password-change-retrieve', { requestId }, doctor2Cookie);
  assert.equal(ret.status, 404, 'other doctor cannot read the request');
  const cancel = await call('POST', '/api/sync/password-change-cancel', { requestId }, doctor2Cookie);
  assert.equal(cancel.status, 404, 'other doctor cannot cancel the request');
  const req = await call('POST', '/api/sync/password-change-request', { mrn: PAT_MRN }, doctor2Cookie);
  assert.equal(req.status, 404, 'other doctor does not own this patient');

  const still = await call('POST', '/api/sync/password-change-retrieve', { requestId }, doctorCookie);
  assert.equal(still.status, 200);
  assert.equal(still.data.completed, false, 'request still pending/approved for the owner');
});

test('correct OTP approves: reset token issued and stored only as a hash', async () => {
  const r = await call('POST', '/api/sync/patient/password-change-approve', { requestId, otp }, patientCookie);
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.ok(typeof r.data.resetToken === 'string' && r.data.resetToken.length >= 20, 'reset token returned');
  resetToken = r.data.resetToken;

  const rows = sql('SELECT * FROM password_change_requests WHERE id = ?', requestId);
  assert.equal(rows.length, 1);
  const row = rows[0];
  assert.equal(row.status, 'approved');
  assert.ok(!('new_pass' in row) && !('new_pass_plain' in row), 'no password columns in the table');
  assert.ok(typeof row.reset_token_hash === 'string' && row.reset_token_hash.length === 64, 'token hash stored');
  assert.notEqual(row.reset_token_hash, resetToken, 'raw token is never stored');
  assert.equal(row.reset_token_used, 0);

  const doc = await call('POST', '/api/sync/password-change-retrieve', { requestId }, doctorCookie);
  assert.equal(doc.status, 200);
  assert.equal(doc.data.completed, false, 'not complete until the patient sets a password');
  assert.ok(!('password' in doc.data) && !('newPassword' in doc.data), 'retrieve never returns a password');
});

test('reset token is checked and the new password must be long enough', async () => {
  const wrongToken = await call('POST', '/api/sync/patient/password-change-set',
    { requestId, resetToken: 'x'.repeat(32), newPassword: PAT_NEW }, patientCookie);
  assert.equal(wrongToken.status, 401, JSON.stringify(wrongToken.data));
  const shortPass = await call('POST', '/api/sync/patient/password-change-set',
    { requestId, resetToken, newPassword: 'short' }, patientCookie);
  assert.equal(shortPass.status, 400, 'short password rejected');
});

test('patient sets own password; token is single-use; old password stops working', async () => {
  const set = await call('POST', '/api/sync/patient/password-change-set',
    { requestId, resetToken, newPassword: PAT_NEW }, patientCookie);
  assert.equal(set.status, 200, JSON.stringify(set.data));

  const rows = sql('SELECT status, reset_token_hash, reset_token_used FROM password_change_requests WHERE id = ?', requestId);
  assert.equal(rows[0].status, 'completed');
  assert.equal(rows[0].reset_token_used, 1);
  assert.equal(rows[0].reset_token_hash, null, 'token hash cleared after use');

  const reuse = await call('POST', '/api/sync/patient/password-change-set',
    { requestId, resetToken, newPassword: 'AnotherPass!99' }, patientCookie);
  assert.equal(reuse.status, 409, 'reused token rejected');

  const oldLogin = await patientLogin(PAT_OLD);
  assert.equal(oldLogin.status, 401, 'old password no longer works');
  const newLogin = await patientLogin(PAT_NEW);
  assert.equal(newLogin.status, 200, 'new password works: ' + JSON.stringify(newLogin.data));

  const doc = await call('POST', '/api/sync/password-change-retrieve', { requestId }, doctorCookie);
  assert.equal(doc.status, 200);
  assert.equal(doc.data.completed, true, 'doctor sees the change completed');
});

test('cancelled request cannot be approved; a new request expires the old one', async () => {
  const first = await call('POST', '/api/sync/password-change-request', { mrn: PAT_MRN }, doctorCookie);
  assert.equal(first.status, 200);
  const id1 = (await call('GET', '/api/sync/password-change-pending', null, doctorCookie))
    .data.requests.find((x) => x.status === 'pending').id;

  const second = await call('POST', '/api/sync/password-change-request', { mrn: PAT_MRN }, doctorCookie);
  assert.equal(second.status, 200);
  const approveOld = await call('POST', '/api/sync/patient/password-change-approve',
    { requestId: id1, otp: first.data.otp }, patientCookie);
  assert.equal(approveOld.status, 404, 'older request was expired by the new one');

  const id2 = (await call('GET', '/api/sync/password-change-pending', null, doctorCookie))
    .data.requests.find((x) => x.status === 'pending').id;
  const cancel = await call('POST', '/api/sync/password-change-cancel', { requestId: id2 }, doctorCookie);
  assert.equal(cancel.status, 200);
  const approve = await call('POST', '/api/sync/patient/password-change-approve',
    { requestId: id2, otp: second.data.otp }, patientCookie);
  assert.equal(approve.status, 404, 'cancelled request cannot be approved');
  const cancelAgain = await call('POST', '/api/sync/password-change-cancel', { requestId: id2 }, doctorCookie);
  assert.equal(cancelAgain.status, 404);
});

test('expired request is rejected at approve', async () => {
  const r = await call('POST', '/api/sync/password-change-request', { mrn: PAT_MRN }, doctorCookie);
  assert.equal(r.status, 200);
  const list = await call('GET', '/api/sync/password-change-pending', null, doctorCookie);
  const id = list.data.requests.find((x) => x.status === 'pending').id;
  await waitForRow(id);
  await settleDb(); // file mtime must be >100 ms newer than the server's last save
  sql('UPDATE password_change_requests SET expires_at = ? WHERE id = ?', '2020-01-01T00:00:00.000Z', id);
  const approve = await call('POST', '/api/sync/patient/password-change-approve',
    { requestId: id, otp: r.data.otp }, patientCookie);
  assert.equal(approve.status, 400, JSON.stringify(approve.data));
  assert.match(approve.data?.error || '', /expired/i);
  const status = (await call('GET', '/api/sync/password-change-pending', null, doctorCookie))
    .data.requests.find((x) => x.id === id)?.status;
  assert.equal(status, 'expired');
});

test('expired reset token is rejected at set-password', async () => {
  const r = await call('POST', '/api/sync/password-change-request', { mrn: PAT_MRN }, doctorCookie);
  assert.equal(r.status, 200);
  const list = await call('GET', '/api/sync/password-change-pending', null, doctorCookie);
  const id = list.data.requests.find((x) => x.status === 'pending').id;
  const approve = await call('POST', '/api/sync/patient/password-change-approve',
    { requestId: id, otp: r.data.otp }, patientCookie);
  assert.equal(approve.status, 200, JSON.stringify(approve.data));
  await waitForRow(id);
  await settleDb(); // file mtime must be >100 ms newer than the server's last save
  sql('UPDATE password_change_requests SET reset_token_expires = ? WHERE id = ?', '2020-01-01T00:00:00.000Z', id);
  const set = await call('POST', '/api/sync/patient/password-change-set',
    { requestId: id, resetToken: approve.data.resetToken, newPassword: 'YetAnotherPass!77' }, patientCookie);
  assert.equal(set.status, 400, JSON.stringify(set.data));
  assert.match(set.data?.error || '', /expired/i);
  const status = (await call('GET', '/api/sync/password-change-pending', null, doctorCookie))
    .data.requests.find((x) => x.id === id)?.status;
  assert.equal(status, 'expired');
  // Password stays the one the patient set earlier.
  const still = await patientLogin(PAT_NEW);
  assert.equal(still.status, 200);
});
