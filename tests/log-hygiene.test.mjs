// Phase 6: the logger is an allowlist, and this test proves it by trying to
// smuggle PHI through it. If the log line builder ever gains a spread of
// req.body or req.query, these assertions fail before a patient name reaches
// stdout, a log shipper, or a support bundle.
//
// Pure source import — no server boot, no database, no dependencies.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { redactLogLine } = await import('../VELTRUVIA Server/resources/app/src/observability.js');

test('allowlisted request fields survive', () => {
  const line = {
    t: '2026-12-01T00:00:00.000Z', rid: 'abc', method: 'GET', path: '/api/x',
    status: 200, ms: 4, flow: 'sync.doctor_pull', actor: 'doc_1', role: 'doctor',
  };
  assert.deepEqual(redactLogLine(line), line);
});

test('PHI and request payloads are dropped', () => {
  const dirty = {
    t: 'now', method: 'POST', path: '/api/sync', status: 200,
    // everything below must not survive
    name: 'Jane Doe', mrn: 'MRN-ABC123', dob: '1970-01-01',
    note: 'grade IV glioma', body: { patients: [{ name: 'Jane Doe' }] },
    query: '?mrn=MRN-ABC123', headers: { cookie: 'cc_session=...' },
    password: 'hunter2', totp: '123456',
  };
  const out = redactLogLine(dirty);
  const serialised = JSON.stringify(out);
  assert.ok(!/Jane Doe|MRN-ABC123|1970-01-01|glioma|hunter2|123456/.test(serialised));
  assert.deepEqual(Object.keys(out).sort(), ['method', 'path', 'status', 't']);
});

test('unknown future fields are dropped by default', () => {
  assert.deepEqual(redactLogLine({ t: 1, shinyNewField: 'leak' }), { t: 1 });
});

test('null/undefined is safe', () => {
  assert.deepEqual(redactLogLine(undefined), {});
  assert.deepEqual(redactLogLine(null), {});
});
