// load-test.mjs — the number behind "SQLite is enough for one clinic".
//
// Boots a real server with an ephemeral database, signs in, then drives the
// read path the desktop app actually hammers (GET /api/sync) from N concurrent
// clients for a fixed window. Prints throughput and latency percentiles so the
// architecture question ("when does this stop being enough?") has an answer
// measured on this checkout instead of an opinion.
//
// Usage:
//   node scripts/load-test.mjs                    # 25 clients, 10 s
//   node scripts/load-test.mjs --clients 50 --seconds 20
//   node scripts/load-test.mjs --keep-log         # keep the server log
//
// Exit: 0 ok (<1% errors) · 1 too many errors · 2 bad environment.
import { spawn } from 'node:child_process';
import { existsSync, readFileSync, rmSync, mkdtempSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import { tmpdir } from 'node:os';
import net from 'node:net';
import http from 'node:http';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const APP = join(ROOT, 'VELTRUVIA Server', 'resources', 'app');

const arg = (name, fallback) => {
  const i = process.argv.indexOf(name);
  return i > -1 && process.argv[i + 1] ? Number(process.argv[i + 1]) : fallback;
};
const CLIENTS = Math.max(1, arg('--clients', 25));
const SECONDS = Math.max(1, arg('--seconds', 10));
// Default: each client gets its own loopback source address, which measures
// what the server can do. --same-ip puts every client behind one address, the
// way a clinic behind one NAT is, and therefore measures the rate limiter.
const SAME_IP = process.argv.includes('--same-ip');
// Ceiling per client address is 300 requests/minute (app.js apiLimiter), so a
// paced run stays under it and measures latency instead of the limiter.
const PACE = Math.max(0, arg('--pace', 0));
const KEEP_LOG = process.argv.includes('--keep-log');

if (!existsSync(join(APP, 'node_modules'))) { console.error('✗ dependencies not installed in the Server bundle'); process.exit(2); }
if (!existsSync(join(APP, 'src', 'server.js'))) { console.error('✗ server bundle missing'); process.exit(2); }

const DIR = mkdtempSync(join(tmpdir(), 'veltruvia-load-'));
const EMAIL = 'test@example.com';
const PASSWORD = 'load-test-pass-42';
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function freePort(start) {
  for (let p = start; p < start + 200; p++) {
    const ok = await new Promise(res => {
      const s = net.createServer();
      s.once('error', () => res(false));
      s.listen(p, '127.0.0.1', () => s.close(() => res(true)));
    });
    if (ok) return p;
  }
  throw new Error('no free port');
}

const port = await freePort(39700);
const child = spawn(process.execPath, [join(APP, 'src', 'server.js')], {
  cwd: APP,
  env: {
    ...process.env,
    NODE_ENV: 'production',
    JWT_SECRET: randomBytes(32).toString('hex'),
    PHI_ENCRYPTION_KEY: randomBytes(32).toString('hex'),
    ELECTRON_RUN: '1',
    VELTRUVIA_DEMO: 'true',
    VELTRUVIA_DEMO_PASSWORD: PASSWORD,
    HOST: '127.0.0.1',
    PORT: String(port),
    DB_PATH: join(DIR, 'veltruvia.db'),
    SENTRY_DSN: '',
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let log = '';
child.stdout.on('data', d => { log += d; });
child.stderr.on('data', d => { log += d; });

const base = `http://127.0.0.1:${port}`;
async function waitUp() {
  for (let i = 0; i < 150; i++) {
    try { if ((await fetch(base + '/health')).ok) return; } catch {}
    await sleep(200);
  }
  throw new Error('server did not start');
}

async function shutdown() {
  if (child.exitCode === null) {
    child.kill('SIGTERM');
    for (let i = 0; i < 100 && child.exitCode === null; i++) await sleep(100);
    if (child.exitCode === null) child.kill('SIGKILL');
  }
  if (KEEP_LOG) console.log('• server log kept at', join(DIR, 'server.log'));
  else rmSync(DIR, { recursive: true, force: true });
}

function pct(sorted, p) {
  if (!sorted.length) return 0;
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1))];
}

try {
  await waitUp();

  const login = await fetch(base + '/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Veltruvia-Native': '1' },
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
  });
  const { token } = await login.json();
  if (!token) { console.error('✗ login returned no token'); process.exit(2); }

  // Warm-up so the first client is not paying for JS compilation.
  for (let i = 0; i < 5; i++) {
    await fetch(base + '/api/sync', { headers: { Authorization: `Bearer ${token}` } });
  }

  const latencies = [];
  let errors = 0;
  let throttled = 0;
  let statuses = new Map();
  const stopAt = Date.now() + SECONDS * 1000;

  // Keep-alive per client so we measure request handling, not TCP setup.
  function requestOnce(agent) {
    return new Promise((res, rej) => {
      const req = http.request({
        host: '127.0.0.1', port, path: '/api/sync', method: 'GET', agent,
        headers: { Authorization: `Bearer ${token}` },
      }, r => {
        let body = '';
        r.setEncoding('utf8');
        r.on('data', d => { body += d; });
        r.on('end', () => res({ status: r.statusCode, bytes: body.length }));
      });
      req.on('error', rej);
      req.end();
    });
  }

  async function worker(i) {
    const agent = new http.Agent({
      keepAlive: true,
      maxSockets: 1,
      ...(SAME_IP ? {} : { localAddress: `127.0.0.${(i % 250) + 2}` }),
    });
    while (Date.now() < stopAt) {
      const t0 = performance.now();
      try {
        const { status } = await requestOnce(agent);
        latencies.push(performance.now() - t0);
        statuses.set(status, (statuses.get(status) || 0) + 1);
        if (status >= 500) errors++;
        if (status === 429) throttled++;
      } catch {
        errors++;
        latencies.push(performance.now() - t0);
      }
      if (PACE) await sleep(PACE);
    }
    agent.destroy();
  }

  const started = Date.now();
  await Promise.all(Array.from({ length: CLIENTS }, (_, i) => worker(i)));
  const elapsed = (Date.now() - started) / 1000;

  const sorted = [...latencies].sort((a, b) => a - b);
  const rps = sorted.length / elapsed;
  const errPct = sorted.length ? (errors / sorted.length) * 100 : 100;
  const throttlePct = sorted.length ? (throttled / sorted.length) * 100 : 0;

  console.log(`\nVELTRUVIA load test — GET /api/sync`);
  console.log(`  clients          ${CLIENTS}`);
  console.log(`  window           ${elapsed.toFixed(1)} s`);
  console.log(`  requests         ${sorted.length}`);
  console.log(`  throughput       ${rps.toFixed(1)} req/s`);
  console.log(`  latency p50      ${pct(sorted, 50).toFixed(1)} ms`);
  console.log(`  latency p95      ${pct(sorted, 95).toFixed(1)} ms`);
  console.log(`  latency p99      ${pct(sorted, 99).toFixed(1)} ms`);
  console.log(`  errors (5xx/net) ${errors} (${errPct.toFixed(2)}%)`);
  console.log(`  rate limited 429 ${throttled} (${throttlePct.toFixed(2)}%)`);
  console.log(`  source addresses ${SAME_IP ? 'one (--same-ip)' : `${Math.min(CLIENTS, 250)} distinct loopback`}`);
  console.log(`  pace per client  ${PACE ? PACE + ' ms' : 'unpaced'}`);
  console.log(`  statuses         ${[...statuses.entries()].map(([s, n]) => `${s}×${n}`).join(' ')}`);
  console.log(`  db backend       ${(log.match(/\[db\][^\n]*/) || ['unknown'])[0]}`);

  await shutdown();
  if (errPct >= 1) { console.error(`\n✗ ${errPct.toFixed(2)}% of requests failed with 5xx or a network error`); process.exit(1); }
  if (SAME_IP && throttlePct > 50) {
    console.log(`\n⚠ the per-IP rate limiter, not the database, set this ceiling (${throttlePct.toFixed(0)}% of requests got 429).`);
    console.log('  Run without --same-ip to measure server capacity instead.');
  }
  console.log('\n✓ load test passed' + (SAME_IP ? ' (limiter profile)' : ''));
} catch (err) {
  console.error('✗ load test crashed:', err.message);
  console.error(log.slice(-2000));
  await shutdown();
  process.exit(1);
}
