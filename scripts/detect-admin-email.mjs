#!/usr/bin/env node
// Prints the single active admin email from a SQLite DB (or comma-joined list).
// Used by deploy-hardened.sh to auto-detect ADMIN_EMAIL for the smoke test.
import { DatabaseSync } from 'node:sqlite';
const dbPath = process.argv[2];
if (!dbPath) process.exit(0);
try {
  const db = new DatabaseSync(dbPath, { readOnly: true });
  const rows = db.prepare("SELECT email FROM users WHERE role = 'admin' AND active = 1").all();
  db.close();
  if (rows.length === 1) process.stdout.write(String(rows[0].email));
  else if (rows.length > 1) process.stdout.write(rows.map(r => r.email).join(','));
} catch {
  // ignore — caller falls back to configured default
}
