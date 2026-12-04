// ═══════════════════════════════════════════════════════════════════
// External audit sink (risk S6)
// ═══════════════════════════════════════════════════════════════════
// The audit trail lived only on the host that produced it: an operator with
// root, or a lost VM, could take it with them. Set AUDIT_WEBHOOK_URL and every
// audit event is also posted — batched, HMAC-signed, best-effort — to a sink
// the clinic controls (a log collector, an object store behind a function, a
// Slack-compatible endpoint).
//
// Design rules, because an audit forwarder must never become an outage:
//   • never awaited by a request and never throws into one;
//   • the database row is written first and remains the source of truth, so a
//     failed POST loses a copy, never the record;
//   • the queue is bounded — a dead sink cannot grow memory without limit;
//   • a configured secret signs the exact body with HMAC-SHA256, so the sink
//     can refuse forged events.
//
//   AUDIT_WEBHOOK_URL=https://audit.example.org/veltruvia
//   AUDIT_WEBHOOK_SECRET=<shared secret>
//
// Health: sinkStats() is reported at /health?deep=1.
import { createHmac } from 'node:crypto';
import { config } from './config.js';

const MAX_QUEUE = 500;      // events held while the sink is unreachable
const BATCH = 50;           // events per POST
const FLUSH_EVERY_MS = 5000;
const POST_TIMEOUT_MS = 5000;

const queue = [];
let timer = null;
let flushing = false;
let sent = 0;
let failed = 0;
let dropped = 0;
let lastError = null;
let lastSuccessAt = null;

export function sinkConfigured() {
  return Boolean(config.auditWebhookUrl);
}

export function sinkStats() {
  return {
    configured: sinkConfigured(),
    queued: queue.length,
    sent,
    failed,
    dropped,
    lastError,
    lastSuccessAt,
  };
}

function ensureTimer() {
  if (timer || !sinkConfigured()) return;
  timer = setInterval(() => { void flush(); }, FLUSH_EVERY_MS);
  if (typeof timer.unref === 'function') timer.unref();   // never hold the process open
}

// Queue one event. Returns false when no sink is configured, so a caller can
// tell "not forwarded" from "forwarded".
export function enqueueAuditEvent(event) {
  if (!sinkConfigured()) return false;
  if (queue.length >= MAX_QUEUE) {
    // Drop the OLDEST event: the newest are the ones an incident review needs,
    // and the DB still holds every one of them.
    queue.shift();
    dropped++;
  }
  queue.push({ ...event, forwardedAt: new Date().toISOString() });
  ensureTimer();
  if (queue.length >= BATCH) void flush();
  return true;
}

export async function flush() {
  if (flushing || !sinkConfigured() || queue.length === 0) return sinkStats();
  flushing = true;
  const batch = queue.slice(0, BATCH);
  const body = JSON.stringify({ source: 'veltruvia', events: batch });
  try {
    const headers = { 'content-type': 'application/json' };
    if (config.auditWebhookSecret) {
      headers['x-veltruvia-signature'] = 'sha256=' + createHmac('sha256', config.auditWebhookSecret)
        .update(body).digest('hex');
    }
    const res = await fetch(config.auditWebhookUrl, {
      method: 'POST',
      headers,
      body,
      signal: AbortSignal.timeout(POST_TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`sink answered ${res.status}`);
    // Only now are the events gone from the queue.
    queue.splice(0, batch.length);
    sent += batch.length;
    lastSuccessAt = new Date().toISOString();
    lastError = null;
  } catch (err) {
    // Keep the batch queued for the next tick; the bound drops the oldest when
    // the sink stays down, and `dropped` makes that visible instead of silent.
    failed++;
    lastError = err?.message || String(err);
    if (queue.length > MAX_QUEUE) queue.splice(0, queue.length - MAX_QUEUE);
    console.warn('[audit-sink] forward failed:', lastError);
  } finally {
    flushing = false;
  }
  return sinkStats();
}

// Exposed for tests: clear the in-memory counters and queue.
export function _resetForTests() {
  queue.length = 0;
  sent = failed = dropped = 0;
  lastError = null;
  lastSuccessAt = null;
  if (timer) { clearInterval(timer); timer = null; }
}
