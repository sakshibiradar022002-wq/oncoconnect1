// ═══════════════════════════════════════════════════════════════════
// Password change flow — no password is ever held by the server.
//
// The doctor initiates a request and shares an OTP. The patient approves
// with the OTP and receives a single-use reset token, then sets their OWN
// password with it. The server stores only a hash of the reset token and
// never generates or holds a patient password.
//
// Run: node --test tests/password-change.test.js
// ═══════════════════════════════════════════════════════════════════

import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { unlinkSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import net from 'node:net';
import path from 'node:path';
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';

const APP_ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DB_FILE = path.join(APP_ROOT, 'data', 'test-password-change.sqlite');
const TEST_PHI_KEY = '11'.repeat(32);

let BASE = '';
let serverProcess = null;
let serverOutput = '';

function freePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.once('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

function request(method, urlPath, body = null, cookies = '') {
  return new Promise((resolve, reject) => {
    const url = new URL(urlPath, BASE);
    const req = http.request({
      hostname: url.hostname,
      port: url.port,
      path: url.pathname + url.search,
      method,
      headers: { 'Content-Type': 'application/json', ...(cookies ? { Cookie: cookies } : {}) },
    }, (res) => {
      let data = '';
      res.on('data', (c) => data += c);
      res.on('end', () => {
        let json = null;
        try { json = JSON.parse(data); } catch {}
        const setCookie = res.headers['set-cookie'] || [];
        resolve({ status: res.statusCode, body: json ?? data, setCookie });
      });
    });
    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

function extractCookie(setCookie) {
  return setCookie.map((c) => c.split(';')[0]).join('; ');
}

function stopServer() {
  return new Promise((resolve) => {
    const proc = serverProcess;
    serverProcess = null;
    if (!proc) return resolve();
    proc.once('exit', resolve);
    proc.kill('SIGTERM');
    setTimeout(() => { try { proc.kill('SIGKILL'); } catch { /* gone */ } resolve(); }, 5_000);
  });
}

before(async () => {
  for (const suffix of ['', '-wal', '-shm', '.lock']) {
    try { unlinkSync(DB_FILE + suffix); } catch { /* not there */ }
  }
  const port = await freePort();
  BASE = `http://127.0.0.1:${port}`;
  serverProcess = spawn(process.execPath, ['src/server.js'], {
    cwd: APP_ROOT,
    env: {
      ...process.env,
      PORT: String(port),
      DB_PATH: DB_FILE,
      PHI_ENCRYPTION_KEY: TEST_PHI_KEY,
      VELTRUVIA_DEMO: 'true',
      VELTRUVIA_DEMO_PASSWORD: 'testdoc123',
      VELTUVIA_TEST_MODE: '1',
      ELECTRON_RUN: '1',
    },
    stdio: ['ignore', 'ignore', 'pipe'],
  });
  serverProcess.stderr.on('data', (d) => { serverOutput += d; });

  for (let i = 0; i < 40; i++) {
    if (serverProcess.exitCode !== null) break;
    try {
      const res = await request('GET', '/api/health');
      if (res.status === 200) return;
    } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('test server never became healthy' +
    (serverOutput ? '\nserver output:\n' + serverOutput : ''));
}, { timeout: 30_000 });

after(async () => { await stopServer(); });

describe('Password change: no password held by server', { concurrency: 1 }, () => {
  let doctorCookie = '';
  let doctor2Cookie = '';
  let patientCookie = '';
  let requestId = '';
  let otp = '';
  let resetToken = '';

  it('doctor can request a password change for a demo patient (no password returned)', async () => {
    const login = await request('POST', '/api/auth/login', {
      email: 'test@example.com',
      password: 'testdoc123',
    });
    assert.equal(login.status, 200, 'demo doctor login');
    doctorCookie = extractCookie(login.setCookie);

    const res = await request('POST', '/api/sync/password-change-request',
      { mrn: '12345' }, doctorCookie);
    assert.equal(res.status, 200);
    assert.equal(res.body.ok, true);
    assert.match(String(res.body.otp ?? ''), /^\d{6}$/, 'doctor fallback returns a 6-digit OTP');
    // No password is ever generated or returned.
    assert.equal(res.body.newPassword, undefined, 'no password returned to doctor');
    otp = String(res.body.otp);

    const pending = await request('GET', '/api/sync/password-change-pending', null, doctorCookie);
    assert.equal(pending.status, 200);
    const row = pending.body.requests.find((r) => r.mrn === '12345' && r.status === 'pending');
    assert.ok(row, 'the new request is listed as pending');
    requestId = row.id;
  });

  it('the patient can log in with the seeded password', async () => {
    const res = await request('POST', '/api/sync/patient-login', {
      mrn: '12345',
      password: 'testpat123',
    });
    assert.equal(res.status, 200, 'demo patient login with the seeded password');
    patientCookie = extractCookie(res.setCookie);
    assert.ok(patientCookie, 'patient session cookie issued');
  });

  it('wrong OTP is rejected', async () => {
    const res = await request('POST', '/api/sync/patient/password-change-approve',
      { requestId, otp: '000000' }, patientCookie);
    assert.equal(res.status, 401, 'wrong OTP rejected');
  });

  it('patient approval with correct OTP issues a single-use reset token', async () => {
    const approve = await request('POST', '/api/sync/patient/password-change-approve',
      { requestId, otp }, patientCookie);
    assert.equal(approve.status, 200, 'approval with the correct OTP');
    assert.ok(approve.body.resetToken, 'a reset token is issued');
    resetToken = String(approve.body.resetToken);
  });

  it('patient sets their own password with the reset token', async () => {
    const res = await request('POST', '/api/sync/patient/password-change-set',
      { requestId, resetToken, newPassword: 'newpass1234' }, patientCookie);
    assert.equal(res.status, 200, 'password set successfully');
  });

  it('a reused reset token is refused', async () => {
    const res = await request('POST', '/api/sync/patient/password-change-set',
      { requestId, resetToken, newPassword: 'anotherpass' }, patientCookie);
    assert.equal(res.status, 409, 'reused token refused');
  });

  it('the patient can log in with the new password', async () => {
    const res = await request('POST', '/api/sync/patient-login', {
      mrn: '12345',
      password: 'newpass1234',
    });
    assert.equal(res.status, 200, 'login with the new password');
  });

  it('doctor retrieve reports completion and holds no password', async () => {
    const res = await request('POST', '/api/sync/password-change-retrieve', { requestId }, doctorCookie);
    assert.equal(res.status, 200);
    assert.equal(res.body.completed, true);
    assert.equal(res.body.newPassword, undefined, 'no password returned');
  });

  it('a second doctor cannot read another doctor\'s request', async () => {
    // Register a second doctor (email verification skipped via ELECTRON_RUN).
    const reg = await request('POST', '/api/auth/register', {
      name: 'Other Doctor', email: 'other@example.com', password: 'otherdoc1234',
      emailVerificationToken: 'dummy',
    });
    assert.ok(reg.status === 201 || reg.status === 409, 'second doctor registered or exists');
    const login = await request('POST', '/api/auth/login', {
      email: 'other@example.com', password: 'otherdoc1234',
    });
    assert.equal(login.status, 200, 'second doctor can log in');
    doctor2Cookie = extractCookie(login.setCookie);

    const res = await request('POST', '/api/sync/password-change-retrieve', { requestId }, doctor2Cookie);
    assert.equal(res.status, 404, 'cross-doctor access denied');
  });

  it('no password is stored in password_change_requests (at rest)', async () => {
    await stopServer();
    const db = new DatabaseSync(DB_FILE);
    try {
      const row = db.prepare('SELECT * FROM password_change_requests WHERE id = ?').get(requestId);
      assert.ok(row, 'request row present');
      // No password column exists in the new schema; if a legacy one is
      // present it must be empty.
      assert.ok(row.new_pass === undefined || row.new_pass === null,
        'new_pass must not hold a password');
      // reset_token_hash is a hash, not a password, and is cleared after use.
      assert.equal(row.reset_token_hash, null, 'reset token hash cleared after use');
      assert.equal(row.reset_token_used, 1, 'token marked used');
    } finally {
      db.close();
    }
  });
});
