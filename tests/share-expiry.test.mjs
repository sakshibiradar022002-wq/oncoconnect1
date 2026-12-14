// S9 probe: a share link that has passed its expiry date must answer 410.
//
// The API will not mint a link that is already expired (expiresInDays min 1),
// so this test does what a clock would do: it stops the server, moves the
// stored expiry into the past, restarts, and asks for the same URL. The share
// row is AES-256-GCM encrypted, so it is rewritten with the app's own
// encryptPHI/decryptPHI rather than patched as text.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { rmSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import net from 'node:net';

const APP = resolve('VELTRUVIA Server/resources/app');
const PHI_KEY = 'test-phi-key-32-bytes-long-here';
process.env.PHI_ENCRYPTION_KEY = PHI_KEY;
const { decryptPHI, encryptPHI } = await import('../VELTRUVIA Server/resources/app/src/crypto.js');

const PORT = await new Promise((res, rej) => {
  const probe = net.createServer();
  probe.once('error', () => rej(new Error('no free port available')));
  probe.listen(0, '127.0.0.1', () => { const p = probe.address().port; probe.close(() => res(p)); });
});
const base = `http://localhost:${PORT}`;
const dataDir = join(APP, 'share-expiry-tmp');
const dbPath = join(dataDir, 'test.db');

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

try { rmSync(dataDir, { recursive: true, force: true }); } catch {}
mkdirSync(dataDir, { recursive: true });

const env = {
  ...process.env,
  JWT_SECRET: 'test-secret',
  PHI_ENCRYPTION_KEY: PHI_KEY,
  DB_PATH: dbPath,
  PORT: String(PORT),
  NODE_ENV: 'test',
  VELTRUVIA_DEMO: 'true',
  VELTRUVIA_DEMO_PASSWORD: 'testdoc123',
  VELTRUVIA_TEST_MODE: '1',
  GMAIL_USER: '', GMAIL_APP_PASSWORD: '', RESEND_API_KEY: '',
  SMTP_HOST: '', SMTP_USER: '', SMTP_PASS: '',
};

let server = null;
let log = '';

function start() {
  log = '';
  server = spawn('node', ['src/server.js'], { cwd: APP, env, stdio: ['ignore', 'pipe', 'pipe'] });
  server.stdout.on('data', (d) => { log += d; });
  server.stderr.on('data', (d) => { log += d; });
  return server;
}

async function stop() {
  if (!server || server.exitCode !== null) return;
  const done = new Promise((r) => server.once('exit', r));
  server.kill('SIGTERM');
  const t = setTimeout(() => server.kill('SIGKILL'), 5000);
  await done;
  clearTimeout(t);
}

async function waitReady() {
  for (let i = 0; i < 60; i++) {
    try { const r = await fetch(`${base}/health`); if (r.ok) return; } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('server never became ready:\n' + log.slice(-2000));
}

before(async () => { start(); await waitReady(); });

after(async () => {
  await stop();
  try { rmSync(dataDir, { recursive: true, force: true }); } catch {}
});

test('an expired share link returns 410', async () => {
  const login = await fetch(`${base}/api/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'test@example.com', password: 'testdoc123' }),
  });
  assert.equal(login.status, 200, 'demo doctor logs in');
  const cookie = (login.headers.get('set-cookie') || '').split(';')[0];

  const up = await fetch(`${base}/api/images/12345`, {
    method: 'POST',
    headers: { cookie, 'x-filename': 'scan.png', 'content-type': 'image/png' },
    body: PNG,
  });
  const upBody = await up.json();
  assert.equal(up.status, 201, JSON.stringify(upBody));

  const share = await fetch(`${base}/api/images/share`, {
    method: 'POST', headers: { cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ imageId: upBody.image.id, expiresInDays: 7 }),
  });
  const shareBody = await share.json();
  assert.equal(share.status, 200, JSON.stringify(shareBody));
  const { shareToken, shareUrl } = shareBody;

  assert.equal((await fetch(`${base}${shareUrl}`)).status, 200, 'fresh link serves bytes');

  // Move the stored expiry into the past, as time would.
  await stop();
  const key = 'imgshare_' + createHash('sha256').update(String(shareToken)).digest('hex');
  const db = new DatabaseSync(dbPath);
  const row = db.prepare('SELECT v_enc FROM kv_store WHERE k = ?').get(key);
  assert.ok(row, 'share index row exists');
  // The writer encrypted a JSON string, so decrypt returns that string and the
  // record is its second parse — same as readShareIndex().
  const rec = JSON.parse(decryptPHI(row.v_enc));
  assert.ok(rec && rec.expiresAt, 'share row decrypts and carries an expiry');
  rec.expiresAt = new Date(Date.now() - 60_000).toISOString();
  db.prepare("UPDATE kv_store SET v_enc = ?, updated_at = datetime('now') WHERE k = ?")
    .run(encryptPHI(JSON.stringify(rec)), key);
  db.close();

  start();
  await waitReady();
  const expired = await fetch(`${base}${shareUrl}`);
  const body = await expired.json();
  assert.equal(expired.status, 410, JSON.stringify(body));
  assert.match(String(body.error || ''), /expired/i);
});
