// Session lifetime policy (2.7.1), in its own process because the idle window
// is a real wall-clock wait and the cap is set per process.
//
//   browser            → SESSION_ABSOLUTE_MIN 120 here (720 in production), idle 1 min
//   Electron / native  → SESSION_TTL_MIN 10080, no idle cap
//
// The idle path must revoke the row, not just refuse the token: a captured
// cookie replayed after the window has to stay dead.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import net from 'node:net';

const APP = resolve('VELTRUVIA Server/resources/app');
const PORT = 3124;
const base = `http://localhost:${PORT}`;
const dbPath = join(APP, 'session-caps-test.db');

for (const f of [dbPath, dbPath + '-wal', dbPath + '-shm']) { try { rmSync(f); } catch {} }

await new Promise((res, rej) => {
  const probe = net.createServer();
  probe.once('error', () => rej(new Error(`Port ${PORT} in use — kill the stale process first`)));
  probe.listen(PORT, '127.0.0.1', () => probe.close(res));
});

const server = spawn('node', ['src/server.js'], {
  cwd: APP,
  env: {
    ...process.env,
    JWT_SECRET: 'session-caps-secret',
    PHI_ENCRYPTION_KEY: 'test-phi-key-32-bytes-long-here',
    DB_PATH: dbPath,
    PORT: String(PORT),
    NODE_ENV: 'test',
    VELTRUVIA_DEMO: 'true',
    VELTRUVIA_DEMO_PASSWORD: 'testdoc123',
    SESSION_IDLE_MIN: '1',
    SESSION_ABSOLUTE_MIN: '120',
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let out = '';
server.stdout.on('data', d => { out += d; });
server.stderr.on('data', d => { out += d; });

async function waitReady() {
  for (let i = 0; i < 60; i++) {
    try {
      const c = new AbortController();
      const t = setTimeout(() => c.abort(), 1500);
      const r = await fetch(`${base}/health`, { signal: c.signal });
      clearTimeout(t);
      if (r.ok) return true;
    } catch {}
    await new Promise(r => setTimeout(r, 500));
  }
  return false;
}

async function login(extraHeaders = {}) {
  const r = await fetch(`${base}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...extraHeaders },
    body: JSON.stringify({ email: 'test@example.com', password: 'testdoc123' }),
  });
  const data = await r.json();
  const cookie = (r.headers.get('set-cookie') || '').split(',').map(c => c.trim().split(';')[0]).join('; ');
  return { status: r.status, data, cookie };
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

before(async () => {
  const ready = await waitReady();
  if (!ready) {
    console.error('SERVER FAILED TO START:\n' + out.slice(-2000));
    server.kill();
    process.exit(1);
  }
});

after(() => {
  server.kill('SIGKILL');
  setImmediate(() => process.exit(0));
});

test('browser session honours SESSION_ABSOLUTE_MIN from the environment', async () => {
  const r = await login();
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(r.data.session.lifetimeMinutes, 120);
  assert.equal(r.data.session.stayLoggedIn, false);
});

test('stay-logged-in client ignores the clinical absolute cap', async () => {
  const r = await login({ 'user-agent': 'Mozilla/5.0 Electron/33.0.0' });
  assert.equal(r.data.session.lifetimeMinutes, 10080);
  assert.equal(r.data.session.stayLoggedIn, true);
});

test('idle session is refused and revoked; a stay-logged-in session is not', { timeout: 150000 }, async () => {
  const browser = await login();
  const desktop = await login({ 'user-agent': 'Mozilla/5.0 Electron/33.0.0' });
  assert.ok(browser.cookie && desktop.cookie);

  // No requests in between: the idle clock runs from the last one.
  await sleep(63000);

  const browserAfter = await fetch(`${base}/api/admin/users`, { headers: { Cookie: browser.cookie } });
  const browserBody = await browserAfter.json().catch(() => ({}));
  assert.equal(browserAfter.status, 401, 'idle browser session must not authenticate');
  assert.equal(browserBody.code, 'idle_timeout');

  // Replay the same cookie: still dead, because the row was revoked.
  const replay = await fetch(`${base}/api/admin/users`, { headers: { Cookie: browser.cookie } });
  assert.equal(replay.status, 401);

  const desktopAfter = await fetch(`${base}/api/admin/users`, { headers: { Cookie: desktop.cookie } });
  assert.equal(desktopAfter.status, 200, 'the desktop app stays signed in through idle time');
});
