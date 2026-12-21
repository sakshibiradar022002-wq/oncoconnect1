// e2e/visual.spec.mjs — first visual regression checks.
//
// Setup once (needs network):
//   npm i -D @playwright/test
//   npx playwright install chromium
//
// Run against a demo server (see README for the start command):
//   BASE_URL=http://127.0.0.1:3000 npx playwright test --config=e2e/playwright.config.ts visual.spec.mjs
//
// Record or refresh the baseline images (review every image first):
//   BASE_URL=http://127.0.0.1:3000 npx playwright test --config=e2e/playwright.config.ts visual.spec.mjs --update-snapshots
//
// Credentials come from the same sources as pilot-smoke (env vars, creds
// file, or the demo DB). Without credentials the suite is skipped.
//
// Dynamic parts (version string, toasts) are masked. Add selectors to MASK
// when a new element changes on every run (dates, counters, user names).

import { test, expect } from '@playwright/test';
import { readFileSync, existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const MASK = ['[data-app-version]', '.toast', '#toast-container'];

async function resolveCreds() {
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
  let pass = process.env.VELTRUVIA_ADMIN_PASS || null;
  if (!pass) {
    const home = process.env.HOME || '/home/ubuntu';
    for (const f of [`${home}/veltruvia-admin-credentials.txt`, `${home}/veltruvia/app/.demo-admin-password`]) {
      if (existsSync(f)) {
        const content = readFileSync(f, 'utf8');
        const m = content.match(/password:\s*(\S+)/i);
        pass = m ? m[1] : content.trim();
        break;
      }
    }
  }
  if (!emails.length || !pass) return null;
  const base = (process.env.BASE_URL || 'http://127.0.0.1:3000').replace(/\/$/, '');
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
  await expect(page.locator('#app')).toBeVisible({ timeout: 15000 });
}

test.describe('visual regression', () => {
  test.skip(!USER || !PASS, 'VELTRUVIA admin credentials not found — skipping');

  test('login screen', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#auth-screen')).toBeVisible();
    await expect(page).toHaveScreenshot('login.png', {
      mask: MASK.map(s => page.locator(s)),
      fullPage: false,
    });
  });

  test('patient list panel', async ({ page }) => {
    await login(page);
    await page.click('button[data-action*="showPanel:patients"]');
    await expect(page.locator('#pat-list .patient-row').first()).toBeVisible({ timeout: 15000 });
    await expect(page).toHaveScreenshot('patient-list.png', {
      mask: MASK.map(s => page.locator(s)),
      fullPage: false,
    });
  });
});
