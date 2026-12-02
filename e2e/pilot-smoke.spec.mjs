// e2e/pilot-smoke.spec.mjs — gate ⑥ morning green/red signal.
//
// Run:  npx playwright test --config=e2e/playwright.config.ts
//
// Covers the four flows a pilot morning must prove in ~2 minutes:
//   1. admin login lands on the dashboard (app visible)
//   2. patient list renders at least one row
//   3. a clinical note can be saved and survives a reopen
//   4. logout returns to the login screen
//
// Credentials resolve automatically on the VM (env vars → creds files → DB);
// no secrets need to be pasted into the shell. If none are found the suite
// is skipped (exit 0) so CI without secrets stays green.

import { test, expect } from '@playwright/test';
import { readFileSync, existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

async function resolveCreds() {
  // Candidate admin emails (may be several — probe to find the one whose
  // password matches the creds file instead of guessing / comma-joining).
  let emails = [];
  if (process.env.VELTRUVIA_ADMIN_USER) {
    emails = process.env.VELTRUVIA_ADMIN_USER.split(',').map(s => s.trim()).filter(Boolean);
  } else {
    const home = process.env.HOME || '/home/ubuntu';
    const dbPath = process.env.VELTRUVIA_DB_PATH || `${home}/veltruvia/app/chemocure.db`;
    if (existsSync(dbPath)) {
      try {
        const db = new DatabaseSync(dbPath, { readOnly: true });
        const rows = db.prepare("SELECT email FROM users WHERE role = 'admin' AND active = 1").all();
        db.close();
        emails = rows.map(r => String(r.email));
      } catch { /* fall through */ }
    }
  }
  // Candidate password.
  let pass = process.env.VELTRUVIA_ADMIN_PASS || null;
  if (!pass) {
    const home = process.env.HOME || '/home/ubuntu';
    const candidateFiles = [
      `${home}/veltruvia-admin-credentials.txt`,
      `${home}/veltruvia/app/.demo-admin-password`,
    ];
    for (const f of candidateFiles) {
      if (existsSync(f)) {
        const content = readFileSync(f, 'utf8');
        const m = content.match(/password:\s*(\S+)/i);
        pass = m ? m[1] : content.trim();
        break;
      }
    }
  }
  if (!emails.length || !pass) return null;

  // Prefer an account that actually authenticates (probes the live API).
  const base = (process.env.BASE_URL || 'https://veltruvia.duckdns.org').replace(/\/$/, '');
  for (const email of emails) {
    try {
      const r = await fetch(`${base}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-veltruvia-native': '1' },
        body: JSON.stringify({ email, password: pass }),
      });
      const data = await r.json().catch(() => ({}));
      if (r.ok && data && data.user) return { user: email, pass };
    } catch { /* try next */ }
  }
  // None authenticated — return first so the error message is informative.
  return { user: emails[0], pass };
}

const _creds = await resolveCreds();
const USER = _creds ? _creds.user : '';
const PASS = _creds ? _creds.pass : '';

async function login(page) {
  await page.goto('/');
  await page.fill('#li-email', USER);
  await page.fill('#li-pass', PASS);
  await page.click('[data-action="doLogin"]');
  try {
    await expect(page.locator('#app')).toBeVisible({ timeout: 15000 });
  } catch (e) {
    const msg = (await page.locator('#login-msg').textContent().catch(() => '')) || '';
    throw new Error(`login failed for ${USER}: ${msg.trim() || '(no message)'}${msg.trim().toLowerCase().includes('totp') ? ' — TOTP required' : ''}`);
  }
}

test.describe('pilot smoke', () => {
  test.skip(!USER || !PASS, 'VELTRUVIA admin credentials not found — skipping');

  test('admin login lands on dashboard', async ({ page }) => {
    await login(page);
    await expect(page.locator('#auth-screen')).toBeHidden({ timeout: 15000 });
  });

  test('patient list renders at least one row', async ({ page }) => {
    await login(page);
    await page.click('button[data-action*="showPanel:patients"]');
    const rows = page.locator('#pat-list .patient-row');
    await expect(rows.first()).toBeVisible({ timeout: 15000 });
    expect(await rows.count()).toBeGreaterThan(0);
  });

  test('clinical note can be saved and survives reopen', async ({ page }) => {
    await login(page);
    await page.click('button[data-action*="showPanel:patients"]');
    const firstRow = page.locator('#pat-list .patient-row').first();
    await expect(firstRow).toBeVisible({ timeout: 15000 });
    // open the record directly (bypasses the data-action dispatcher + timing)
    const mrn = await firstRow.getAttribute('data-action');
    const mrnVal = (mrn || '').replace(/^openRecord:/, '');
    await page.evaluate((m) => { if (typeof openRecord === 'function') openRecord(m); }, mrnVal);
    try {
      await page.waitForFunction(() => document.getElementById('record-shell')?.classList.contains('open'), null, { timeout: 15000 });
    } catch (e) {
      const info = await page.evaluate(() => ({
        hasOpenRecord: typeof openRecord === 'function',
        shellClass: document.getElementById('record-shell')?.className || null,
        selectedMRN: (typeof selectedMRN !== 'undefined') ? selectedMRN : null,
        patInLS: (typeof selectedMRN !== 'undefined') ? !!localStorage.getItem('pat_' + selectedMRN) : null,
      }));
      throw new Error(`record shell did not open: ${JSON.stringify(info)}`);
    }
    const note = `smoke-${Date.now()}`;
    // The clinical-notes textarea lives in the identity tab which may not be
    // the active tab after openRecord; set + save via evaluate to avoid a
    // visibility race, then verify persistence through localStorage.
    await page.evaluate((n) => {
      const el = document.getElementById('r-clin-notes');
      if (el) el.value = n;
    }, note);
    const before = await page.evaluate(() => ({
      selectedMRN: (typeof selectedMRN !== 'undefined') ? selectedMRN : null,
      fieldValue: (document.getElementById('r-clin-notes') || {}).value,
      hasSaveRecord: typeof saveRecord === 'function',
    }));
    await page.evaluate(async () => { if (typeof saveRecord === 'function') await saveRecord(); });
    await page.waitForTimeout(500);
    const after = await page.evaluate((m) => ({
      selectedMRN: (typeof selectedMRN !== 'undefined') ? selectedMRN : null,
      lsClinNotes: (typeof LS !== 'undefined' && LS.get) ? (LS.get('pat_' + m) || {}).clinNotes : null,
      lsKeys: (typeof LS !== 'undefined' && LS.keys) ? LS.keys('pat_').length : -1,
    }), mrnVal);
    const saved = after.lsClinNotes;
    if (saved !== note) throw new Error(`note did not persist: got ${JSON.stringify(saved)}; before=${JSON.stringify(before)} after=${JSON.stringify(after)} mrnVal=${mrnVal}`);
    // reopen the same patient and confirm the note survived
    await page.evaluate(() => { if (typeof closeRecord === 'function') closeRecord(); });
    await page.waitForFunction(() => !document.getElementById('record-shell')?.classList.contains('open'), null, { timeout: 15000 });
    await page.evaluate((m) => { if (typeof openRecord === 'function') openRecord(m); }, mrnVal);
    await page.waitForFunction(() => document.getElementById('record-shell')?.classList.contains('open'), null, { timeout: 15000 });
    const reopened = await page.evaluate((m) => (typeof LS !== 'undefined' && LS.get) ? (LS.get('pat_' + m) || {}).clinNotes : null, mrnVal);
    if (reopened !== note) throw new Error(`note did not survive reopen: got ${JSON.stringify(reopened)}`);
  });

  test('logout returns to login', async ({ page }) => {
    await login(page);
    await page.click('.logout-btn');
    await expect(page.locator('#auth-screen')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('#app')).toBeHidden({ timeout: 15000 });
  });
});