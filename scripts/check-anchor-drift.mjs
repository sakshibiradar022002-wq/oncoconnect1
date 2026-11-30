#!/usr/bin/env node
/**
 * check-anchor-drift.mjs — exit non-zero when anchoring has silently gone quiet.
 *
 * Anchoring fails open on purpose: if Sepolia is unreachable the clinic keeps
 * working off the encrypted local chain. The cost of that design is that a
 * broken or diverged anchor looks exactly like a healthy system unless someone
 * asks. This asks, and is safe to run from cron or an uptime monitor.
 *
 *   node scripts/check-anchor-drift.mjs
 *   node scripts/check-anchor-drift.mjs --url http://127.0.0.1:3000
 *   node scripts/check-anchor-drift.mjs --json reports/anchor/latest.json
 *
 * Exit: 0 healthy (or anchoring intentionally off) · 1 unhealthy / unreachable.
 *
 * What "unhealthy" means, from GET /health/anchor:
 *   - any failed anchor send                          (anchorStats.failed > 0)
 *   - local chain head ≠ on-chain head past the grace window
 *   - no successful anchor while the local chain moved on
 * A single in-flight gap inside ANCHOR_DRIFT_GRACE_MIN (default 15) is not an
 * alarm: it is a transaction that has not landed yet.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

const arg = (name, fallback = null) => {
  const eq = process.argv.find(a => a.startsWith(name + '='));
  if (eq) return eq.slice(name.length + 1) || fallback;
  const i = process.argv.indexOf(name);
  return i > -1 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
};

const PORT = process.env.PORT || '3000';
const BASE = (arg('--url', process.env.ANCHOR_HEALTH_URL || `http://127.0.0.1:${PORT}`)).replace(/\/+$/, '');
const JSON_OUT = arg('--json', null);

async function main() {
  let res;
  let body;
  try {
    res = await fetch(`${BASE}/health/anchor`, { signal: AbortSignal.timeout(10000) });
    body = await res.json();
  } catch (err) {
    console.error(`[anchor] unreachable at ${BASE}/health/anchor: ${err.message}`);
    process.exit(1);
  }

  if (JSON_OUT) {
    try {
      mkdirSync(dirname(JSON_OUT), { recursive: true });
      writeFileSync(JSON_OUT, JSON.stringify(body, null, 2) + '\n');
      console.log(`[anchor] report → ${JSON_OUT}`);
    } catch (err) {
      console.log(`[anchor] could not write ${JSON_OUT}: ${err.message}`);
    }
  }

  const mode = body.mode || 'unknown';
  const head = body.localHead ? `${String(body.localHead).slice(0, 12)}…` : 'none';
  if (body.ok) {
    console.log(`[anchor] ok · mode=${mode} · head=${head} · sent=${body.sent ?? 0} · failed=${body.failed ?? 0}`);
    process.exit(0);
  }

  console.error(`[anchor] UNHEALTHY · mode=${mode} · head=${head} · onchain=${body.onChainHead ? String(body.onChainHead).slice(0, 12) + '…' : 'none'}`);
  for (const reason of body.reasons || [body.reason || 'no reason reported']) {
    console.error(`[anchor]   - ${reason}`);
  }
  console.error('[anchor] The clinic is still working off the local chain; this is about the public attestation falling behind, not about data loss.');
  process.exit(1);
}

main();
