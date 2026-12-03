// C3's residual is that the allergy list depends on someone retyping it.
// POST /api/fhir/AllergyIntolerance must load a real FHIR export into the same
// store the CDS check reads, map severity sensibly, reject what it cannot
// place (with a reason) instead of dropping it, and be idempotent on re-import.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { rmSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import net from 'node:net';

const APP = resolve('VELTRUVIA Server/resources/app');
const PORT = 3134;
const base = `http://localhost:${PORT}`;
const dataDir = join(APP, 'fhir-allergy-tmp');
const DEMO_PASSWORD = 'fhir-allergy-pass-1';
const MRN = 'C3TEST-1';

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

const bundle = {
  resourceType: 'Bundle',
  type: 'collection',
  entry: [
    {
      resource: {
        resourceType: 'AllergyIntolerance',
        id: 'fhir-a-1',
        clinicalStatus: { coding: [{ code: 'active' }] },
        criticality: 'high',
        code: { text: 'Penicillin V' },
        patient: { reference: `Patient/${MRN}` },
        reaction: [{
          manifestation: [{ text: 'Anaphylaxis with hypotension' }],
          severity: 'severe',
        }],
      },
    },
    {
      resource: {
        resourceType: 'AllergyIntolerance',
        id: 'fhir-a-2',
        code: { text: 'Sulfamethoxazole' },
        reaction: [{ manifestation: [{ text: 'Rash' }], severity: 'moderate' }],
        // deliberately no patient reference: must be rejected, not guessed
      },
    },
  ],
};

test('a FHIR bundle loads the allergy list the CDS check reads', async () => {
  const login = await call('/api/auth/login', { method: 'POST', body: { email: 'test@example.com', password: DEMO_PASSWORD } });
  assert.equal(login.status, 200, login.text);

  const imported = await call('/api/fhir/AllergyIntolerance', { method: 'POST', body: bundle });
  assert.equal(imported.status, 201, imported.text);
  assert.equal(imported.body.imported.length, 1);
  assert.equal(imported.body.imported[0].mrn, MRN);
  assert.equal(imported.body.imported[0].drugName, 'penicillin v');
  // "Anaphylaxis" in the manifestation outranks the resource's severity field.
  assert.equal(imported.body.imported[0].severity, 'anaphylaxis');
  assert.equal(imported.body.rejected.length, 1);
  assert.match(imported.body.rejected[0].reason, /Patient\/<mrn>/i);

  // It is the same store CDS reads, not a separate corner.
  const allergies = await call(`/api/cds/allergies/${MRN}`);
  assert.equal(allergies.status, 200, allergies.text);
  assert.equal(allergies.body.allergies.length, 1);
  assert.equal(allergies.body.allergies[0].drug_name, 'penicillin v');
  assert.equal(allergies.body.allergies[0].severity, 'anaphylaxis');

  // Re-importing the same bundle updates rather than duplicates.
  const again = await call('/api/fhir/AllergyIntolerance', { method: 'POST', body: bundle });
  assert.equal(again.status, 201, again.text);
  const after = await call(`/api/cds/allergies/${MRN}`);
  assert.equal(after.body.allergies.length, 1, 're-import must not duplicate the row');
});

test('a payload with no AllergyIntolerance resources is refused', async () => {
  const bad = await call('/api/fhir/AllergyIntolerance', {
    method: 'POST',
    body: { resourceType: 'Patient', id: 'nope' },
  });
  assert.equal(bad.status, 400);
  assert.match(bad.body.issue[0].diagnostics, /AllergyIntolerance/);
});
