// ═══════════════════════════════════════════════════════════════════
// Password change flow — expired request handling.
//
// Covers the two expiry paths that the main suite does not exercise:
//   1. OTP approval on an already-expired request → 400 "expired"
//   2. Password set with an already-expired reset token → 400 "expired"
//
// Because the server uses wall-clock time and a 30-minute window, each
// case forces expiry by rewriting the row's expiry column while the
// server is stopped, then restarting it. No production code is changed.
//
// Run: node --test tests/password-change-expired.test.js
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

let BASE = '';
let serverProcess = null;
let serverOutput = '';
let DB_FILE = '';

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

async function startServer(dbFile, clean = false) {
  DB_FILE = dbFile;
  if (clean) {
    for (const suffix of ['', '-wal', '-shm', '.lock']) {
      try { unlinkSync(dbFile + suffix); } catch { /* not there */ }
    }
  }
  const port = await freePort();
  BASE = `http://127.0.0.1:${port}`;
  serverOutput = '';
  serverProcess = spawn(process.execPath, ['src/server.js'], {
    cwd: APP_ROOT,
    env: {
      ...process.env,
      PORT: String(port),
      DB_PATH: dbFile,
      PHI_ENCRYPTION_KEY: '11'.repeat(32),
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
}

const PAST = new Date(Date.now() - 60 * 60 * 1000).toISOString();

describe('Password change: expired OTP approval', () => {
  let doctorCookie = '';
  let patientCookie = '';
  let requestId = '';
  let otp = '';

  before(async () => {
    await startServer(path.join(APP_ROOT, 'data', 'test-pcr-expired-otp.sqlite'), true);
  }, { timeout: 30_000 });

  after(async () => {
    await stopServer();
    for (const suffix of ['', '-wal', '-shm', '.lock']) {
      try { unlinkSync(DB_FILE + suffix); } catch { /* not there */ }
    }
  });

  it('expired request: OTP approval returns 400 and marks row expired', async () => {
    const login = await request('POST', '/api/auth/login', { email: 'test@example.com', password: 'testdoc123' });
    assert.equal(login.status, 200);
    doctorCookie = extractCookie(login.setCookie);

    const res = await request('POST', '/api/sync/password-change-request', { mrn: '12345' }, doctorCookie);
    assert.equal(res.status, 200);
    otp = String(res.body.otp);
    const pending = await request('GET', '/api/sync/password-change-pending', null, doctorCookie);
    const row = pending.body.requests.find((r) => r.mrn === '12345' && r.status === 'pending');
    assert.ok(row);
    requestId = row.id;

    const plogin = await request('POST', '/api/sync/patient-login', { mrn: '12345', password: 'testpat123' });
    assert.equal(plogin.status, 200);
    patientCookie = extractCookie(plogin.setCookie);

    // Let the server flush its in-memory DB to disk before stopping.
    await new Promise((r) => setTimeout(r, 6000));
    // Force expiry by rewriting the row while the server is stopped.
    await stopServer();
    const db = new DatabaseSync(DB_FILE);
    try {
      db.prepare('UPDATE password_change_requests SET expires_at = ? WHERE id = ?').run(PAST, requestId);
    } finally {
      db.close();
    }
    await startServer(DB_FILE, false);

    // Sessions may not survive the restart; re-authenticate to be safe.
    const rl = await request('POST', '/api/sync/patient-login', { mrn: '12345', password: 'testpat123' });
    assert.equal(rl.status, 200, 'patient re-login after restart');
    patientCookie = extractCookie(rl.setCookie);

    const approve = await request('POST', '/api/sync/patient/password-change-approve',
      { requestId, otp }, patientCookie);
    assert.equal(approve.status, 400, 'expired request rejected');
    assert.match(String(approve.body.error ?? ''), /expir/i, 'error mentions expiry');

    // Verify the row was marked expired.
    await stopServer();
    const db2 = new DatabaseSync(DB_FILE);
    try {
      const r = db2.prepare('SELECT status FROM password_change_requests WHERE id = ?').get(requestId);
      assert.equal(r.status, 'expired');
    } finally {
      db2.close();
    }
    // leave server stopped; after() cleanup handles files
    serverProcess = null;
  });
});

describe('Password change: expired reset token', () => {
  let doctorCookie = '';
  let patientCookie = '';
  let requestId = '';
  let otp = '';
  let resetToken = '';

  before(async () => {
    await startServer(path.join(APP_ROOT, 'data', 'test-pcr-expired-token.sqlite'), true);
  }, { timeout: 30_000 });

  after(async () => {
    await stopServer();
    for (const suffix of ['', '-wal', '-shm', '.lock']) {
      try { unlinkSync(DB_FILE + suffix); } catch { /* not there */ }
    }
  });

  it('expired reset token: password set returns 400 and marks row expired', async () => {
    const login = await request('POST', '/api/auth/login', { email: 'test@example.com', password: 'testdoc123' });
    assert.equal(login.status, 200);
    doctorCookie = extractCookie(login.setCookie);

    const res = await request('POST', '/api/sync/password-change-request', { mrn: '12345' }, doctorCookie);
    assert.equal(res.status, 200);
    otp = String(res.body.otp);
    const pending = await request('GET', '/api/sync/password-change-pending', null, doctorCookie);
    const row = pending.body.requests.find((r) => r.mrn === '12345' && r.status === 'pending');
    assert.ok(row);
    requestId = row.id;

    const plogin = await request('POST', '/api/sync/patient-login', { mrn: '12345', password: 'testpat123' });
    assert.equal(plogin.status, 200);
    patientCookie = extractCookie(plogin.setCookie);

    const approve = await request('POST', '/api/sync/patient/password-change-approve',
      { requestId, otp }, patientCookie);
    assert.equal(approve.status, 200);
    resetToken = String(approve.body.resetToken);

    // Let the server flush its in-memory DB to disk before stopping.
    await new Promise((r) => setTimeout(r, 6000));
    // Force reset-token expiry.
    await stopServer();
    const db = new DatabaseSync(DB_FILE);
    try {
      db.prepare('UPDATE password_change_requests SET reset_token_expires = ? WHERE id = ?').run(PAST, requestId);
    } finally {
      db.close();
    }
    await startServer(DB_FILE, false);

    // Sessions may not survive the restart; re-authenticate to be safe.
    const rl = await request('POST', '/api/sync/patient-login', { mrn: '12345', password: 'testpat123' });
    assert.equal(rl.status, 200, 'patient re-login after restart');
    patientCookie = extractCookie(rl.setCookie);

    const setRes = await request('POST', '/api/sync/patient/password-change-set',
      { requestId, resetToken, newPassword: 'newpass1234' }, patientCookie);
    assert.equal(setRes.status, 400, 'expired reset token rejected');
    assert.match(String(setRes.body.error ?? ''), /expir/i, 'error mentions expiry');

    await stopServer();
    const db2 = new DatabaseSync(DB_FILE);
    try {
      const r = db2.prepare('SELECT status FROM password_change_requests WHERE id = ?').get(requestId);
      assert.equal(r.status, 'expired');
    } finally {
      db2.close();
    }
    serverProcess = null;
  });
});
