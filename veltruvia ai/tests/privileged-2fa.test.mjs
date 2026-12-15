// Roadmap #1: a privileged account must not reach PHI with a password alone.
// With REQUIRE_PRIVILEGED_2FA=true the login succeeds but the session is
// enrolment-only: every endpoint except TOTP setup/enable and logout answers
// 403 TOTP_ENROLMENT_REQUIRED. Once enrolled the account works normally, and
// 2FA can no longer be switched off.
//
// Also covers POST /api/auth/change-password: the current password is
// re-checked, and every session the account holds is revoked.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { rmSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import net from 'node:net';
import crypto from 'node:crypto';

const APP = resolve('VELTRUVIA Server/resources/app');
const PORT = 3132;
const base = `http://localhost:${PORT}`;
const dataDir = join(APP, 'priv-2fa-tmp');
const DEMO_PASSWORD = 'mandate-check-pass-1';
const NEW_PASSWORD = 'brand-new-pass-9';

try { rmSync(dataDir, { recursive: true, force: true }); } catch {}
mkdirSync(dataDir, { recursive: true });

const server = spawn('node', ['src/server.js'], {
  cwd: APP,
  env: {
    ...process.env,
    JWT_SECRET: 'test-secret',
    PHI_ENCRYPTION_KEY: 'test-phi-key-32-bytes-long-here',
    DB_PATH: join(dataDir, 'test.db'),
    PORT: String(PORT),
    NODE_ENV: 'test',
    VELTRUVIA_DEMO: 'true',
    VELTRUVIA_DEMO_PASSWORD: DEMO_PASSWORD,
    VELTRUVIA_TEST_MODE: '1',
    REQUIRE_PRIVILEGED_2FA: 'true',
    GMAIL_USER: '', GMAIL_APP_PASSWORD: '', RESEND_API_KEY: '',
    SMTP_HOST: '', SMTP_USER: '', SMTP_PASS: '',
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let out = '';
server.stdout.on('data', d => { out += d; });
server.stderr.on('data', d => { out += d; });

test.after(() => {
  server.kill('SIGKILL');
  try { rmSync(dataDir, { recursive: true, force: true }); } catch {}
  setImmediate(() => process.exit(0));
});

await new Promise((res, rej) => {
  const probe = net.createServer();
  probe.once('error', () => rej(new Error(`Port ${PORT} in use`)));
  probe.listen(PORT, '127.0.0.1', () => probe.close(res));
});

before(async () => {
  for (let i = 0; i < 60; i++) {
    try { const r = await fetch(`${base}/health`); if (r.ok) return; } catch {}
    await new Promise(r => setTimeout(r, 500));
  }
  throw new Error('server never became ready:\n' + out.slice(-2000));
});

// ── RFC 6238, mirroring src/crypto.js ─────────────────────────────
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
function base32Decode(str) {
  let bits = 0, value = 0;
  const buf = [];
  for (const ch of String(str).toUpperCase()) {
    const idx = B32.indexOf(ch);
    if (idx === -1) continue;
    value = (value << 5) | idx; bits += 5;
    if (bits >= 8) { buf.push((value >>> (bits - 8)) & 0xff); bits -= 8; }
  }
  return Buffer.from(buf);
}
function totpCode(secret, counter) {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(counter));
  const h = crypto.createHmac('sha1', base32Decode(secret)).update(msg).digest();
  const o = h[h.length - 1] & 0x0f;
  const n = ((h[o] & 0x7f) << 24 | h[o + 1] << 16 | h[o + 2] << 8 | h[o + 3]) % 1e6;
  return String(n).padStart(6, '0');
}
const step = () => Math.floor(Date.now() / 30000);

let cookie = '';
async function call(path, { method = 'GET', body } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const set = res.headers.getSetCookie?.() || [];
  if (set.length) cookie = set[0].split(';')[0];
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch {}
  return { status: res.status, body: json, text };
}

// Shared with the password test: the enrolment secret is not readable back.
let secret = null;

test('a privileged login without TOTP is enrolment-only', async () => {
  const login = await call('/api/auth/login', {
    method: 'POST',
    body: { email: 'test@example.com', password: DEMO_PASSWORD },
  });
  assert.equal(login.status, 200, `demo login failed: ${login.text}`);
  assert.equal(login.body.totpEnrolmentRequired, true, 'login must announce the pending enrolment');

  // Clinical and admin surface is refused with a machine-readable code, so the
  // UI can route to enrolment instead of showing a bare 403.
  for (const path of ['/api/admin/users', '/api/auth/search-patients?q=a', '/api/cds/allergies/TEST-0001']) {
    const r = await call(path);
    assert.equal(r.status, 403, `${path} must be blocked before enrolment: ${r.text}`);
    assert.equal(r.body?.code, 'TOTP_ENROLMENT_REQUIRED', `${path} needs the enrolment code`);
  }

  // Enrolment itself must still work, or the account is bricked.
  const setup = await call('/api/auth/totp/setup', { method: 'POST', body: { password: DEMO_PASSWORD } });
  assert.equal(setup.status, 200, `enrolment setup blocked: ${setup.text}`);
  secret = setup.body.secret;
  assert.ok(secret);

  const enrolStep = step();
  const enable = await call('/api/auth/totp/enable', { method: 'POST', body: { code: totpCode(secret, enrolStep) } });
  assert.equal(enable.status, 200, `enrolment enable blocked: ${enable.text}`);
  assert.ok(enable.body.session?.expiresAt, 'enrolment must hand back a usable session');

  // A normal session was minted, so the account is usable immediately.
  const users = await call('/api/admin/users');
  assert.equal(users.status, 200, `account still blocked after enrolment: ${users.text}`);

  // The admin view an operator needs before switching the mandate on.
  const coverage = await call('/api/admin/2fa-coverage');
  assert.equal(coverage.status, 200, coverage.text);
  assert.equal(coverage.body.mandated, true);
  assert.ok(coverage.body.activePrivileged >= 1);
  assert.equal(coverage.body.enrolled, 1, JSON.stringify(coverage.body));
  assert.equal(coverage.body.notEnrolled.length, 0);
  assert.equal(users.body.users.find(u => u.email === 'test@example.com').twoFactorEnabled, true);

  // Turning the second factor off would be the way around the mandate.
  const disable = await call('/api/auth/totp/disable', { method: 'POST', body: { code: totpCode(secret, enrolStep + 1) } });
  assert.equal(disable.status, 409, `2FA must not be disablable under the mandate: ${disable.text}`);
  assert.equal(disable.body?.code, 'TOTP_MANDATED');
});

test('changing a password revokes every session the account holds', async () => {
  const wrong = await call('/api/auth/change-password', {
    method: 'POST',
    body: { currentPassword: 'not-the-password', newPassword: NEW_PASSWORD },
  });
  assert.equal(wrong.status, 401, 'a wrong current password must be refused');

  const weak = await call('/api/auth/change-password', {
    method: 'POST',
    body: { currentPassword: DEMO_PASSWORD, newPassword: 'short' },
  });
  assert.equal(weak.status, 400, 'the existing password policy still applies');

  const ok = await call('/api/auth/change-password', {
    method: 'POST',
    body: { currentPassword: DEMO_PASSWORD, newPassword: NEW_PASSWORD },
  });
  assert.equal(ok.status, 200, `password change failed: ${ok.text}`);
  assert.ok(ok.body.sessionsRevoked >= 1, 'at least this session must be reported as revoked');

  // The cookie this test still holds must be dead, not merely replaced.
  const after = await call('/api/admin/users');
  assert.equal(after.status, 401, `a revoked session must not keep working: ${after.text}`);

  // The old credential is gone; the new one works (2FA code still required).
  cookie = '';
  const oldPw = await call('/api/auth/login', { method: 'POST', body: { email: 'test@example.com', password: DEMO_PASSWORD } });
  assert.equal(oldPw.status, 401, 'the old password must stop working');
  const newPw = await call('/api/auth/login', {
    method: 'POST',
    body: { email: 'test@example.com', password: NEW_PASSWORD, totpCode: totpCode(secret, step() + 1) },
  });
  assert.equal(newPw.status, 200, `the new password must work: ${newPw.text}`);
});
