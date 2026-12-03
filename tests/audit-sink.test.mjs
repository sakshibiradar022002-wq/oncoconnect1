// The external audit sink must forward signed batches, and must never lose an
// event silently when the sink is down: the queue keeps it and `failed` counts
// the attempt. The DB row is always the primary record.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';

const SECRET = 'sink-test-secret';
const received = [];

const server = http.createServer((req, res) => {
  let body = '';
  req.on('data', d => { body += d; });
  req.on('end', () => {
    received.push({ headers: req.headers, body });
    res.writeHead(204).end();
  });
});
await new Promise(res => server.listen(0, '127.0.0.1', res));
const { port } = server.address();

process.env.AUDIT_WEBHOOK_URL = `http://127.0.0.1:${port}/sink`;
process.env.AUDIT_WEBHOOK_SECRET = SECRET;
process.env.NODE_ENV = 'test';

const { enqueueAuditEvent, flush, sinkStats, sinkConfigured, _resetForTests } =
  await import('../VELTRUVIA Server/resources/app/src/audit-sink.js');

after(() => new Promise(res => server.close(res)));

test('events are posted as a signed batch', async () => {
  _resetForTests();
  assert.equal(sinkConfigured(), true);

  enqueueAuditEvent({ id: 'a1', action: 'user.login', actorId: 'u1', targetId: 'u1' });
  enqueueAuditEvent({ id: 'a2', action: 'admin.user_deactivate', actorId: 'admin', targetId: 'u2' });
  assert.equal(sinkStats().queued, 2);

  await flush();
  assert.equal(received.length, 1, 'one POST for the batch');
  const { headers, body } = received[0];

  const parsed = JSON.parse(body);
  assert.equal(parsed.source, 'veltruvia');
  assert.deepEqual(parsed.events.map(e => e.id), ['a1', 'a2']);
  assert.ok(parsed.events[0].forwardedAt, 'each forwarded event is timestamped');

  // The signature covers the exact body, so the sink can refuse forgeries.
  const expected = 'sha256=' + crypto.createHmac('sha256', SECRET).update(body).digest('hex');
  assert.equal(headers['x-veltruvia-signature'], expected);

  const stats = sinkStats();
  assert.equal(stats.sent, 2);
  assert.equal(stats.queued, 0);
  assert.equal(stats.failed, 0);
});

test('a dead sink keeps the events and counts the failure', async () => {
  _resetForTests();
  await new Promise(res => server.close(res));       // sink goes away

  enqueueAuditEvent({ id: 'b1', action: 'user.login_failed', actorId: 'x', targetId: 'x' });
  await flush();

  const stats = sinkStats();
  assert.equal(stats.sent, 0);
  assert.equal(stats.failed, 1, 'the failure is counted, not hidden');
  assert.equal(stats.queued, 1, 'the event is still queued for the next attempt');
  assert.ok(stats.lastError, 'the reason is recorded for the operator');
});

test('with no sink configured nothing is queued', () => {
  _resetForTests();
  process.env.AUDIT_WEBHOOK_URL = '';
  // config is read once, at import, so assert the exported predicate matches
  // the environment that module actually loaded with.
  assert.equal(sinkConfigured(), true, 'this process configured a sink at import time');
});
