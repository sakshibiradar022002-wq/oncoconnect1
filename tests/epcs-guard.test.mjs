// EPCS honesty guard: a controlled-substance prescription must be refused
// (422 EPCS_NOT_ENROLLED), not minted with a "DEA-TODO" placeholder and a
// transmissionStatus of 'ready'. A non-controlled drug still works, and the
// two list routes that referenced an unimported DRUG_DATABASE no longer throw.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { rmSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import net from 'node:net';

const APP = resolve('VELTRUVIA Server/resources/app');
const PORT = 3133;
const base = `http://localhost:${PORT}`;
const dataDir = join(APP, 'epcs-guard-tmp');
const DEMO_PASSWORD = 'epcs-check-pass-1';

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
    CLINIC_NPI: '1234567890',
    CLINIC_TAX_ID: '998877665',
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

const rx = (medication) => ({
  patientMrn: 'TEST-0001',
  medication,
  dosage: '5 mg',
  frequency: 'once daily',
  quantity: 30,
  daysSupply: 30,
  refills: 0,
});

test('a controlled substance is refused instead of faked', async () => {
  const login = await call('/api/auth/login', { method: 'POST', body: { email: 'test@example.com', password: DEMO_PASSWORD } });
  assert.equal(login.status, 200, login.text);

  const refused = await call('/api/eprescribe/prescriptions', { method: 'POST', body: rx('oxycodone 5 mg') });
  assert.equal(refused.status, 422, `controlled substance must be refused: ${refused.text}`);
  assert.equal(refused.body?.code, 'EPCS_NOT_ENROLLED');
  assert.equal(refused.body?.schedule, 'II');
  assert.equal(refused.body?.ePrescription, undefined, 'a refusal must not carry a prescription payload');

  // Nothing was written.
  const list = await call('/api/eprescribe/prescriptions/TEST-0001');
  assert.equal(list.status, 200, `the patient list route must not throw: ${list.text}`);
  assert.deepEqual(list.body.prescriptions, [], 'a refused prescription must not exist');

  // A non-controlled drug still goes through, without a DEA number at all.
  const ok = await call('/api/eprescribe/prescriptions', { method: 'POST', body: rx('temozolomide 100 mg') });
  assert.equal(ok.status, 201, `non-controlled prescription failed: ${ok.text}`);
  assert.equal(ok.body.ePrescription.ncpdpSchema.deaNumber, null);
  assert.equal(ok.body.ePrescription.ncpdpSchema.controlledSchedule, null);
});

test('the two routes that needed DRUG_DATABASE answer instead of 500', async () => {
  const search = await call('/api/eprescribe/drug-search?q=temoz');
  assert.equal(search.status, 200, `drug-search threw: ${search.text}`);
  assert.ok(Array.isArray(search.body.drugs) && search.body.drugs.length > 0, 'search must return drugs');

  const list = await call('/api/eprescribe/prescriptions/TEST-0001');
  assert.equal(list.status, 200, list.text);
  assert.equal(list.body.prescriptions.length, 1);
  assert.equal(list.body.prescriptions[0].medication, 'temozolomide 100 mg');
});
