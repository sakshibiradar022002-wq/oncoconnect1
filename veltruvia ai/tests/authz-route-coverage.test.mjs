// Phase 4 exit criterion: deny-by-default authz, asserted at the source level.
//
// Every router file under src/routes/ must reference the auth gate
// (`authenticate` or `requireAuth`) unless it is on the explicit public list
// below. A new route file that forgets auth fails this test instead of
// shipping an open endpoint.
//
// The second half guards against role checks spreading back into handlers:
// the hand-rolled `req.auth.role ===` sites that remain are behaviour
// switches or the "first user is admin" gate, listed with their reason, so
// the count can only go down.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROUTES = resolve('VELTRUVIA Server/resources/app/src/routes');

// Routers intentionally reachable without a session.
//   openapi.js — public API documentation
//   dosing.js  — not mounted in app.js (kept for reference); must not be
//                mounted until it gains auth.
// blockchain.js is public on purpose: /api/blockchain/{status,blocks,verify}
// serve chain metadata and SHA-256 hashes for the two public chain pages, and
// never a block's `data` (which holds audit action, actor and target).
const PUBLIC_OK = new Set(['openapi.js', 'dosing.js', 'blockchain.js']);

const files = readdirSync(ROUTES).filter(f => f.endsWith('.js')).sort();

test('every route file is behind the auth gate or explicitly public', () => {
  const missing = [];
  for (const f of files) {
    if (PUBLIC_OK.has(f)) continue;
    const src = readFileSync(join(ROUTES, f), 'utf8');
    if (!/authenticate|requireAuth/.test(src)) missing.push(f);
  }
  assert.deepEqual(missing, [], `route files with no auth gate: ${missing.join(', ')}`);
});

// Existing hand-rolled role comparisons. Each is one of:
//   admin*.js, email.js — the "instance admin OR role=admin" gate
//   sync.js             — patient-view vs doctor-view switch on shared routes
//   enhancements.js     — attachment owner/admin check
// None is a plain access gate that requireRole could replace, so the count is
// pinned. Raising it is a review decision, not an accident.
const ROLE_COMPARISON_BUDGET = {
  'admin.js': 1,
  'admin-dashboard.js': 1,
  'email.js': 1,
  'sync.js': 4,
  'enhancements.js': 2,
};

test('hand-rolled role comparisons do not grow', () => {
  const over = [];
  for (const f of files) {
    const src = readFileSync(join(ROUTES, f), 'utf8');
    const count = (src.match(/req\.auth\.role\s*===/g) || []).length;
    const allowed = ROLE_COMPARISON_BUDGET[f] ?? 0;
    if (count > allowed) over.push(`${f}: ${count} (budget ${allowed})`);
  }
  assert.deepEqual(over, [], `new hand-rolled role checks:\n${over.join('\n')}`);
});

test('admin routers authenticate first and deny with 403', () => {
  for (const f of ['admin.js', 'admin-dashboard.js']) {
    const src = readFileSync(join(ROUTES, f), 'utf8');
    assert.match(src, /\.use\(\s*authenticate\s*\)/, `${f} must mount authenticate`);
    assert.match(src, /res\.status\(403\)/, `${f} must deny with 403`);
  }
});
