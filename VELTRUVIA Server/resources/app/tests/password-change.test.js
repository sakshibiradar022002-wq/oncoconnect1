// ═══════════════════════════════════════════════════════════════════
// Password change flow — the generated password must never sit in the
// database in the clear.
//
// Before this test existed, /api/sync/password-change-request stored the new
// patient password verbatim in password_change_requests.new_pass_plain for up
// to 30 minutes — and forever for a request nobody retrieved — so every backup
// of the DB carried a working patient credential. The "ciphertext at rest" test
// below fails if that ever comes back.
//
// The database is written through the app's sql.js adapter, which keeps rows in
// memory and snapshots to the file on flushDb() / shutdown. The disk assertion
// runs after the server is stopped, so it reads the real on-disk state rather
// than a stale snapshot.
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
// Own database: the demo seed encrypts PHI with a key generated per process, so
// a row written by an earlier run could not be decrypted by this one.
const DB_FILE = path.join(APP_ROOT, 'data', 'test-password-change.sqlite');
// Fixed key for this run, so seeding and serving agree.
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
      // Spelled as src/db/index.js reads them: VELTRUVIA, with the R.
      VELTRUVIA_DEMO: 'true',
      VELTRUVIA_DEMO_PASSWORD: 'testdoc123',
      VELTUVIA_TEST_MODE: '1',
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

describe('Password change: no plaintext password at rest', { concurrency: 1 }, () => {
  let doctorCookie = '';
  let patientCookie = '';
  let requestId = '';
  let issuedPassword = '';
  let otp = '';
  let untakenId = '';
  let untakenPassword = '';

  it('doctor can request a password change for a demo patient', async () => {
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
    // Mail and SMS are unconfigured in tests, so the doctor fallback returns
    // the OTP the doctor shows the patient in person.
    assert.match(String(res.body.otp ?? ''), /^\d{6}$/, 'doctor fallback returns a 6-digit OTP');
    assert.ok(res.body.newPassword, 'the doctor is shown the new password once');
    otp = String(res.body.otp);
    issuedPassword = String(res.body.newPassword);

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

  it('patient approval lets the doctor retrieve the same password exactly once', async () => {
    const approve = await request('POST', '/api/sync/patient/password-change-approve',
      { requestId, otp }, patientCookie);
    assert.equal(approve.status, 200, 'approval with the correct OTP');

    const first = await request('POST', '/api/sync/password-change-retrieve', { requestId }, doctorCookie);
    assert.equal(first.status, 200, 'approved request is retrievable');
    assert.equal(first.body.newPassword, issuedPassword, 'decrypted value equals what was issued');

    const second = await request('POST', '/api/sync/password-change-retrieve', { requestId }, doctorCookie);
    assert.equal(second.status, 409, 'a second retrieval is refused, not served again');
  });

  it('creates a second, never-retrieved request for the at-rest assertion', async () => {
    const res = await request('POST', '/api/sync/password-change-request',
      { mrn: '12345' }, doctorCookie);
    assert.equal(res.status, 200);
    assert.ok(res.body.newPassword);
    untakenPassword = String(res.body.newPassword);

    const pending = await request('GET', '/api/sync/password-change-pending', null, doctorCookie);
    const row = pending.body.requests.find((r) => r.mrn === '12345' && r.status === 'pending');
    assert.ok(row, 'the second request is pending');
    untakenId = row.id;
  });

  it('new_pass_plain is ciphertext on disk, never the password', async () => {
    assert.ok(untakenId, 'a pending request id is required for this assertion');

    // Read the file the way a backup or an attacker would: after shutdown, with
    // no running process to ask. Shutdown is what snapshots sql.js memory.
    await stopServer();

    let row = null;
    for (let i = 0; i < 30 && !row; i++) {
      const db = new DatabaseSync(DB_FILE);
      try {
        row = db.prepare('SELECT new_pass_plain FROM password_change_requests WHERE id = ?').get(untakenId);
      } finally {
        db.close();
      }
      if (!row) await new Promise((r) => setTimeout(r, 100));
    }
    assert.ok(row, 'request row is present on disk');

    const stored = String(row.new_pass_plain ?? '');
    assert.ok(stored, 'the password is still held for retrieval, so the column is not NULL');
    assert.match(stored, /^v1\.[A-Za-z0-9+/=]+\.[A-Za-z0-9+/=]+\.[A-Za-z0-9+/=]+$/,
      'stored value must be an AES-GCM v1 blob');
    assert.notEqual(stored, untakenPassword, 'stored value must not be the plaintext password');
    assert.ok(!stored.includes(untakenPassword), 'plaintext must not appear anywhere in the column');

    // The request that was retrieved has been cleared, so nothing lingers there.
    const db = new DatabaseSync(DB_FILE);
    try {
      const retrieved = db.prepare('SELECT new_pass_plain FROM password_change_requests WHERE id = ?').get(requestId);
      assert.equal(retrieved.new_pass_plain, null, 'retrieved request no longer holds a credential');
    } finally {
      db.close();
    }
  });
});
