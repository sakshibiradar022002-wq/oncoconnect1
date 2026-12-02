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

function resolveCreds() {
  if (process.env.VELTRUVIA_ADMIN_USER && process.env.VELTRUVIA_ADMIN_PASS) {
    return { user: process.env.VELTRUVIA_ADMIN_USER, pass: process.env.VELTRUVIA_ADMIN_PASS };
  }
  const home = process.env.HOME || '/home/ubuntu';
  const candidateFiles = [
    `${home}/veltruvia-admin-credentials.txt`,
    `${home}/veltruvia/app/.demo-admin-password`,
  ];
  let pass = null;
  for (const f of candidateFiles) {
    if (existsSync(f)) {
      const content = readFileSync(f, 'utf8');
      const m = content.match(/password:\s*(\S+)/i);
      pass = m ? m[1] : content.trim();
      break;
    }
  }
  let user = process.env.VELTRUVIA_ADMIN_USER || null;
  if (!user) {
    const dbPath = process.env.VELTRUVIA_DB_PATH || `${home}/veltruvia/app/chemocure.db`;
    if (existsSync(dbPath)) {
      try {
        const db = new DatabaseSync(dbPath, { readOnly: true });
        const rows = db.prepare("SELECT email FROM users WHERE role = 'admin' AND active = 1").all();
        db.close();
        if (rows.length === 1) user = String(rows[0].email);
        else if (rows.length > 1) user = rows.map(r => String(r.email)).join(',');
      } catch { /* fall through */ }
    }
  }
  if (user && pass) return { user, pass };
  return null;
}

const _creds = resolveCreds();
const USER = _creds ? _creds.user : (process.env.VELTRUVIA_ADMIN_USER || '');
const PASS = _creds ? _creds.pass : (process.env.VELTRUVIA_ADMIN_PASS || '');

test.describe('pilot smoke', () => {
  test.skip(!USER || !PASS, 'VELTRUVIA admin credentials not found — skipping');

  test('admin login lands on dashboard', async ({ page }) => {
    await page.goto('/');
    await page.fill('#li-email', USER);
    await page.fill('#li-pass', PASS);
    await page.click('[data-action="doLogin"]');
    await expect(page.locator('#app')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('#auth-screen')).toBeHidden({ timeout: 15000 });
  });

  test('patient list renders at least one row', async ({ page }) => {
    await page.goto('/');
    await page.fill('#li-email', USER);
    await page.fill('#li-pass', PASS);
    await page.click('[data-action="doLogin"]');
    await expect(page.locator('#app')).toBeVisible({ timeout: 15000 });
    await page.click('button[data-action*="showPanel:patients"]');
    const rows = page.locator('#pat-list .patient-row');
    await expect(rows.first()).toBeVisible({ timeout: 15000 });
    expect(await rows.count()).toBeGreaterThan(0);
  });

  test('clinical note can be saved and survives reopen', async ({ page }) => {
    await page.goto('/');
    await page.fill('#li-email', USER);
    await page.fill('#li-pass', PASS);
    await page.click('[data-action="doLogin"]');
    await expect(page.locator('#app')).toBeVisible({ timeout: 15000 });
    await page.click('button[data-action*="showPanel:patients"]');
    const firstRow = page.locator('#pat-list .patient-row').first();
    await expect(firstRow).toBeVisible({ timeout: 15000 });
    await firstRow.click();
    const noteField = page.locator('#r-clin-notes');
    await expect(noteField).toBeVisible({ timeout: 15000 });
    const note = `smoke-${Date.now()}`;
    await noteField.fill(note);
    await page.evaluate(async () => { if (typeof saveRecord === 'function') await saveRecord(); });
    await page.waitForTimeout(500);
    // reopen the same patient and confirm the note persisted
    await page.evaluate(() => { if (typeof closeRecord === 'function') closeRecord(); });
    await firstRow.click();
    await expect(noteField).toHaveValue(note, { timeout: 15000 });
  });

  test('logout returns to login', async ({ page }) => {
    await page.goto('/');
    await page.fill('#li-email', USER);
    await page.fill('#li-pass', PASS);
    await page.click('[data-action="doLogin"]');
    await expect(page.locator('#app')).toBeVisible({ timeout: 15000 });
    await page.click('.logout-btn');
    await expect(page.locator('#auth-screen')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('#app')).toBeHidden({ timeout: 15000 });
  });
});
EOF