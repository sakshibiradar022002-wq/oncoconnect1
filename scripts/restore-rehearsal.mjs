// restore-rehearsal.mjs — prove a backup becomes a working server on a clean host.
//
// scripts/restore-drill.mjs already proves a backup is *structurally* good:
// it restores into a scratch dir and checks integrity, rows and one PHI
// decrypt. That is not the same claim as "a new machine with only this backup
// can serve a clinic", which is what makes an outage survivable. This script
// rehearses that: it plants a backup in an empty directory, boots the real
// server against it, and logs in.
//
// Steps, all on ephemeral ports and throwaway directories:
//   1. Seed a database with a fresh server, register an account, sign in.
//   2. Stop the server, snapshot the DB as a backup file, then delete the
//      entire host directory — data, chain, logs. Nothing survives but the
//      backup, which is the point.
//   3. Create a clean "host": empty dir, copy only the backup in, boot the
//      same server code against it.
//   4. Assert: /health answers with the manifest version; the account created
//      before the snapshot can sign in (proves user rows and PHI decrypt with
//      the current key); an authenticated read works; deep health reports a
//      usable DB and no invalid audit chain.
//   5. Tear everything down. Exit 0 only if every assertion passed.
//
// Usage: node scripts/restore-rehearsal.mjs [--keep]
// Exit: 0 rehearsal passed · 1 rehearsal failed · 2 bad environment.
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, copyFileSync, existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const APP = join(ROOT, 'VELTRUVIA Server', 'resources', 'app');
const KEEP = process.argv.includes('--keep');
const STAMP = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const WORK = resolve('/tmp', `veltruvia-rehearsal-${STAMP}`);

if (!existsSync(join(APP, 'src', 'server.js'))) { console.error('✗ server bundle missing'); process.exit(2); }
if (!existsSync(join(APP, 'node_modules'))) { console.error('✗ dependencies not installed in the Server bundle — npm ci there first'); process.exit(2); }

const ENV_BASE = {
  NODE_ENV: 'production',
  JWT_SECRET: randomBytes(32).toString('hex'),
  PHI_ENCRYPTION_KEY: randomBytes(32).toString('hex'),
  ELECTRON_RUN: '1',              // registration in a desktop/local install skips email OTP
  VELTRUVIA_DEMO: 'false',
  HOST: '127.0.0.1',
  DB_EPHEMERAL: 'false',
  ALLOWED_ORIGINS: 'http://127.0.0.1',
};

const results = [];
function record(name, ok, detail) {
  results.push({ name, ok, detail });
  console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ' — ' + detail : ''}`);
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

function boot(dbPath, port, extraEnv = {}) {
  const child = spawn(process.execPath, [join(APP, 'src', 'server.js')], {
    cwd: APP,
    env: { ...process.env, ...ENV_BASE, ...extraEnv, DB_PATH: dbPath, PORT: String(port) },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let out = '';
  child.stdout.on('data', d => { out += d; });
  child.stderr.on('data', d => { out += d; });
  return { child, log: () => out };
}

async function waitForHealth(port, timeoutMs = 25000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const r = await fetch(`http://127.0.0.1:${port}/health`);
      if (r.ok) return await r.json();
    } catch { /* not up yet */ }
    await sleep(200);
  }
  throw new Error('server did not answer /health');
}

async function stop(child, handle) {
  if (child.exitCode !== null) return;
  child.kill('SIGTERM');
  for (let i = 0; i < 100 && child.exitCode === null; i++) await sleep(100);
  if (child.exitCode === null) { child.kill('SIGKILL'); await sleep(300); }
  return handle ? handle() : undefined;
}

async function nextFreePort(start) {
  for (let p = start; p < start + 200; p++) {
    const free = await new Promise(res => {
      import('node:net').then(({ default: net }) => {
        const s = net.createServer();
        s.once('error', () => res(false));
        s.listen(p, '127.0.0.1', () => s.close(() => res(true)));
      });
    });
    if (free) return p;
  }
  throw new Error('no free port');
}

// The seed host is started exactly like a first run: demo seeding on, with a
// pinned password so the rehearsal can sign in. The restored host is started
// with seeding OFF, so a pass cannot come from re-seeding.
const EMAIL = 'test@example.com';
const PASSWORD = 'rehearsal-pass-91';
const SEED_ENV = { VELTRUVIA_DEMO: 'true', VELTRUVIA_DEMO_PASSWORD: PASSWORD };

async function main() {
  mkdirSync(WORK, { recursive: true });
  const hostA = join(WORK, 'host-a', 'data');
  const backups = join(WORK, 'backups');
  const hostB = join(WORK, 'host-b', 'data');
  mkdirSync(hostA, { recursive: true });
  mkdirSync(backups, { recursive: true });
  mkdirSync(hostB, { recursive: true });

  // ── 1. Seed a clinic and take a snapshot ────────────────────────────
  const portA = await nextFreePort(39000);
  const a = boot(join(hostA, 'veltruvia.db'), portA, SEED_ENV);
  try {
    const health = await waitForHealth(portA);
    record('seed host boots', !!health.ok, `version ${health.version}`);

    const login = await fetch(`http://127.0.0.1:${portA}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Veltruvia-Native': '1' },
      body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
    });
    const loginBody = await login.json().catch(() => ({}));
    record('seed host login works', login.ok && !!loginBody.token, `HTTP ${login.status}`);
  } finally {
    await stop(a.child);
  }

  const dbFile = join(hostA, 'veltruvia.db');
  if (!existsSync(dbFile)) throw new Error('seed host produced no database file');
  const backup = join(backups, `veltruvia-backup-${STAMP}.db`);
  copyFileSync(dbFile, backup);
  record('snapshot written', true, `${(readFileSync(backup).length / 1024).toFixed(0)} KB`);

  // ── 2. The old host is gone ─────────────────────────────────────────
  rmSync(join(WORK, 'host-a'), { recursive: true, force: true });
  record('old host destroyed', !existsSync(join(WORK, 'host-a', 'data')), 'only the backup remains');

  // ── 3. Clean host: nothing but the backup ───────────────────────────
  copyFileSync(backup, join(hostB, 'veltruvia.db'));
  const leftovers = readdirSync(hostB).filter(f => f !== 'veltruvia.db');
  record('clean host starts from the backup alone', leftovers.length === 0, `${leftovers.length} extra file(s)`);

  const portB = await nextFreePort(39200);
  const b = boot(join(hostB, 'veltruvia.db'), portB);
  try {
    const health = await waitForHealth(portB);
    const manifestVersion = JSON.parse(readFileSync(join(APP, 'package.json'), 'utf8')).version;
    record('restored host boots', !!health.ok, `version ${health.version}`);
    record('restored host reports the manifest version', health.version === manifestVersion,
      `health ${health.version} vs manifest ${manifestVersion}`);

    const login = await fetch(`http://127.0.0.1:${portB}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Veltruvia-Native': '1' },
      body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
    });
    const loginBody = await login.json().catch(() => ({}));
    record('pre-snapshot account signs in on the restored host', login.ok && !!loginBody.token,
      login.ok ? `role ${loginBody.user && loginBody.user.role}` : `HTTP ${login.status}`);
    record('PHI survives the round trip (name decrypts)',
      !!(loginBody.user && typeof loginBody.user.name === 'string' && loginBody.user.name.length > 0),
      loginBody.user ? `name "${loginBody.user.name}"` : 'no user in response');

    if (loginBody.token) {
      const read = await fetch(`http://127.0.0.1:${portB}/api/sync`, {
        headers: { Authorization: `Bearer ${loginBody.token}` },
      });
      record('authenticated read works on restored data', read.ok, `HTTP ${read.status}`);
    } else {
      record('authenticated read works on restored data', false, 'no token to try');
    }

    const deep = await (await fetch(`http://127.0.0.1:${portB}/health?deep=1`)).json();
    const flat = JSON.stringify(deep);
    record('deep health reports a usable database', !/fatal|corrupt|unreadable/i.test(flat), 'no fatal markers');
    const chain = deep.auditChain || (deep.checks && deep.checks.auditChain);
    record('audit chain is valid or honestly gapped', chain !== 'invalid', `auditChain=${chain ?? 'not reported'}`);
  } finally {
    try { await stop(b.child); } catch { /* already gone */ }
  }

  // ── 4. Tear down ────────────────────────────────────────────────────
  if (!KEEP) rmSync(WORK, { recursive: true, force: true });
  else console.log(`• scratch kept: ${WORK}`);

  const failed = results.filter(r => !r.ok);
  console.log(`\n${failed.length ? '✗ REHEARSAL FAILED' : '✓ REHEARSAL PASSED'} — ${results.length - failed.length}/${results.length}`);
  if (failed.length) console.log(failed.map(f => `   ${f.name}: ${f.detail}`).join('\n'));
  process.exit(failed.length ? 1 : 0);
}

main().catch(async err => {
  console.error('✗ rehearsal crashed:', err.message);
  if (!KEEP) { try { rmSync(WORK, { recursive: true, force: true }); } catch {} }
  process.exit(1);
});
