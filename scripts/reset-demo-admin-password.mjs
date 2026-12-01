#!/usr/bin/env node
/**
 * reset-demo-admin-password.mjs — recovery tool for a lost demo-admin password.
 *
 * Resets the password for test@example.com to a known value, writes it to
 * .demo-admin-password next to the database (matching the app's own flow) and
 * to ~/veltruvia-admin-credentials.txt in the format deploy-hardened.sh reads.
 *
 * STOP THE SERVICE FIRST — a running server may hold the DB in memory and
 * overwrite this change.
 *
 *   sudo systemctl stop veltruvia
 *   node scripts/reset-demo-admin-password.mjs --yes
 *   # or pin a password:
 *   node scripts/reset-demo-admin-password.mjs --yes --password testdoc123
 *   sudo systemctl start veltruvia
 *
 * Nothing is written without --yes. A VACUUM INTO backup is taken first.
 */
import { existsSync, mkdirSync, writeFileSync, copyFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pbkdf2Sync, randomBytes } from 'node:crypto';

const APP_DIR = process.env.APP_DIR || '/home/ubuntu/veltruvia/app';
const SELF = fileURLToPath(import.meta.url);

function arg(name, fallback = null) {
  const eq = process.argv.find(a => a.startsWith(name + '='));
  if (eq) return eq.slice(name.length + 1) || fallback;
  const i = process.argv.indexOf(name);
  return i > -1 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

const DB_PATH = resolve(arg('--db', process.env.DB_PATH || join(APP_DIR, 'chemocure.db')));
const CONFIRMED = process.argv.includes('--yes');
const PINNED = arg('--password');

async function openDb(path) {
  try {
    const { DatabaseSync } = await import('node:sqlite');
    return new DatabaseSync(path);
  } catch {}
  const { createRequire } = await import('node:module');
  const req = createRequire(join(APP_DIR, 'package.json'));
  const Database = req('better-sqlite3');
  return new Database(path);
}

const stamp = () => new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);

if (!existsSync(DB_PATH)) {
  console.error(`[reset] database not found: ${DB_PATH}`);
  process.exit(1);
}

const admin = await (async () => {
  const db = await openDb(DB_PATH);
  db.exec('PRAGMA foreign_keys = OFF');
  const row = db.prepare('SELECT id, email, role, active FROM users WHERE email = ?').get('test@example.com');
  db.close();
  return row;
})();

if (!admin) {
  console.error('[reset] no user row for test@example.com in this database');
  process.exit(1);
}
if (admin.role !== 'admin') {
  console.error(`[reset] test@example.com exists but role is '${admin.role}', not admin — refusing`);
  process.exit(1);
}

const newPassword = PINNED && String(PINNED).trim()
  ? String(PINNED).trim()
  : 'vlt-' + randomBytes(12).toString('base64url');

if (!CONFIRMED) {
  console.log('[reset] DRY RUN — nothing written. Re-run with --yes.');
  console.log(`[reset] would reset password for ${admin.id} (${admin.email}), active=${admin.active}`);
  console.log(`[reset] new password: ${newPassword}`);
  console.log(`[reset] db: ${DB_PATH}`);
  process.exit(0);
}

// Backup first
const backupDir = join(dirname(DB_PATH), 'backups');
mkdirSync(backupDir, { recursive: true });
const backupPath = join(backupDir, `pre-reset-${stamp()}.db`);
const db0 = await openDb(DB_PATH);
db0.exec(`VACUUM INTO '${backupPath.replace(/'/g, "''")}'`);
db0.close();
console.log(`[reset] backup: ${backupPath}`);

// Update hash
const salt = randomBytes(16);
const hash = pbkdf2Sync(newPassword, salt, 210000, 64, 'sha512');
const ph = `pbkdf2$210000$${salt.toString('hex')}$${hash.toString('hex')}`;
const db = await openDb(DB_PATH);
db.exec('PRAGMA foreign_keys = OFF');
db.exec('BEGIN');
try {
  db.prepare('UPDATE users SET password_hash = ?, active = 1 WHERE id = ?').run(ph, admin.id);
  db.exec('COMMIT');
} catch (e) {
  try { db.exec('ROLLBACK'); } catch {}
  db.close();
  console.error('[reset] failed:', e.message);
  process.exit(1);
}
db.close();
console.log(`[reset] password updated for ${admin.email}`);

// Write .demo-admin-password next to DB (app's own convention)
const pwFile = join(dirname(DB_PATH), '.demo-admin-password');
try {
  writeFileSync(pwFile, newPassword + '\n', { mode: 0o600 });
  console.log(`[reset] wrote ${pwFile}`);
} catch (e) {
  console.warn(`[reset] could not write ${pwFile}: ${e.message}`);
}

// Write creds file in deploy-hardened.sh format
const credsFile = process.env.CREDS_FILE || join(process.env.HOME || '/home/ubuntu', 'veltruvia-admin-credentials.txt');
try {
  writeFileSync(credsFile, `password: ${newPassword}\n`, { mode: 0o600 });
  console.log(`[reset] wrote ${credsFile}`);
} catch (e) {
  console.warn(`[reset] could not write ${credsFile}: ${e.message}`);
}

console.log('');
console.log('  New admin password: ' + newPassword);
console.log('  Email:              test@example.com');
console.log('');
console.log('  Now run: sudo env ADMIN_EMAIL=test@example.com ./scripts/deploy-hardened.sh stage');
