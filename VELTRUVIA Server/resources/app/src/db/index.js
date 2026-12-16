// Single shared SQLite connection via the adapter (better-sqlite3 or node:sqlite).

import { readFileSync, writeFileSync, mkdirSync, copyFileSync, readdirSync, unlinkSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { pbkdf2Sync, randomBytes } from 'node:crypto';
import { config } from '../config.js';
import { openDatabase, activeImpl } from './adapter.js';
import { encryptPHI, randomToken } from '../crypto.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

export const db = await openDatabase(config.dbPath);
await db.pragma('journal_mode = WAL');
await db.pragma('foreign_keys = ON');
console.log(`[db] using ${activeImpl()}`);

export function closeDb() {
  if (db && typeof db.close === 'function') db.close();
}

export function flushDb() {
  if (db && typeof db.flush === 'function') db.flush();
}

export async function initSchema() {
  // ── Phase 2: versioned migrations via PRAGMA user_version ──────────────
  // Migration files live in db/migrations/NNN-name.sql and are applied in
  // numeric order. user_version tracks the highest applied migration.
  const migrationsDir = join(__dirname, 'migrations');
  let migrationFiles = [];
  try {
    migrationFiles = readdirSync(migrationsDir)
      .filter(f => /^\d{3}-.+\.sql$/.test(f))
      .sort();
  } catch { /* no migrations dir — treat as none */ }

  const allowErrors = String(process.env.ALLOW_MIGRATION_ERRORS || '').trim() === '1';
  const runMigration = async (file) => {
    const sql = readFileSync(join(migrationsDir, file), 'utf8');
    try {
      await db.exec(sql);
      const num = parseInt(file.slice(0, 3), 10);
      await db.pragma(`user_version = ${num}`);
      console.log(`[db] migration ${file} applied`);
    } catch (e) {
      if (allowErrors) {
        console.warn(`[db] migration ${file} (ALLOW_MIGRATION_ERRORS=1):`, e.message);
      } else {
        throw new Error(`[db] migration ${file} failed: ${e.message}`);
      }
    }
  };

  const uvRow = await db.prepare('PRAGMA user_version').get();
  const currentVersion = Number(uvRow && uvRow.user_version) || 0;

  if (currentVersion === 0) {
    // Detect whether this is an existing database (tables already present)
    // or a fresh one. Existing DBs are bootstrapped without re-running 001.
    let hasUsers = false;
    try {
      const row = await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='users'").get();
      hasUsers = !!row;
    } catch { hasUsers = false; }

    if (hasUsers) {
      // Bootstrap: ensure every column added since the original schema exists.
      // These ALTERs are idempotent (wrapped in try/catch) — they only matter
      // for databases created before a given column was introduced.
      const alters = [
        'ALTER TABLE users ADD COLUMN totp_enc TEXT',
        'ALTER TABLE users ADD COLUMN totp_last_counter INTEGER',
        'ALTER TABLE sessions ADD COLUMN last_activity TEXT',
        'ALTER TABLE sessions ADD COLUMN stay_logged_in INTEGER DEFAULT 0',
        'ALTER TABLE password_change_requests ADD COLUMN reset_token_hash TEXT',
        'ALTER TABLE password_change_requests ADD COLUMN reset_token_expires TEXT',
        'ALTER TABLE password_change_requests ADD COLUMN reset_token_used INTEGER NOT NULL DEFAULT 0',
        'ALTER TABLE prescriptions ADD COLUMN composition TEXT',
        'ALTER TABLE prescriptions ADD COLUMN timing TEXT',
        'ALTER TABLE prescriptions ADD COLUMN when_to_take TEXT',
      ];
      for (const stmt of alters) {
        try { await db.exec(stmt); } catch { /* already there */ }
      }
      await db.pragma('user_version = 1');
      console.log('[db] existing database bootstrapped to migration v1');
    } else {
      // Fresh database: apply 001-initial.sql
      const initFile = migrationFiles.find(f => f.startsWith('001-'));
      if (initFile) await runMigration(initFile);
      else console.warn('[db] no 001-initial.sql found in migrations/');
    }
  } else {
    // Apply any migrations newer than the current version
    for (const file of migrationFiles) {
      const num = parseInt(file.slice(0, 3), 10);
      if (num <= currentVersion) continue;
      await runMigration(file);
    }
  }

  // Catch-up pass: a database bootstrapped from a pre-migration schema is
  // stamped at v1 by the branch above and would otherwise never receive a
  // migration added later (v2, v3, …). Re-read the version and apply the rest.
  {
    const appliedRow = await db.prepare('PRAGMA user_version').get();
    const applied = Number(appliedRow && appliedRow.user_version) || 0;
    for (const file of migrationFiles) {
      const num = parseInt(file.slice(0, 3), 10);
      if (num <= applied) continue;
      await runMigration(file);
    }
  }

  // Backfill: ensure user_version is at least 1 after bootstrap
  const vRow = await db.prepare('PRAGMA user_version').get();
  const v = Number(vRow && vRow.user_version) || 0;
  if (v === 0 && migrationFiles.length > 0) {
    await db.pragma('user_version = 1');
  }

  const finalRow = await db.prepare('PRAGMA user_version').get();
  console.log('[db] schema ready (migration v' + (Number(finalRow && finalRow.user_version) || 0) + ')');

  // Boot-time restore point: snapshot the healthy DB so a later corruption
  // always has a recent backup for repairCorruptDb (src/db/adapter.js) to
  // restore from. Keep 14 *boot* snapshots only, so periodic and shutdown
  // backups are never pruned by a restart-heavy machine.
  try {
    flushDb();                                  // sql.js: write RAM → disk now
    const bdir = join(dirname(config.dbPath), 'backups');
    mkdirSync(bdir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const bootFile = join(bdir, `veltruvia-boot-${stamp}.db`);
    copyFileSync(config.dbPath, bootFile);
    // Validate the SQLite header before keeping the snapshot.
    let valid = false;
    try {
      const head = readFileSync(bootFile).subarray(0, 16);
      valid = head.equals(Buffer.from('SQLite format 3\u0000', 'latin1'));
    } catch { valid = false; }
    if (!valid) {
      try { unlinkSync(bootFile); } catch {}
      console.error('[db] boot snapshot invalid — not kept');
    } else {
      const boots = readdirSync(bdir)
        .filter(f => f.startsWith('veltruvia-boot-') && f.endsWith('.db'))
        .sort();
      for (const stale of boots.slice(0, Math.max(0, boots.length - 14))) {
        try { unlinkSync(join(bdir, stale)); } catch {}
      }
      console.log('[db] boot snapshot written to backups/');
    }
  } catch { /* best-effort — never block boot */ }
}

// ── Demo account seeding ──────────────────────────────────────────
// SECURITY: OFF by default. A fresh install starts with NO known
// credentials — the first admin registers via /api/auth/register.
// Set VELTRUVIA_DEMO=true to seed the classic demo accounts
// (doctor test@example.com, patient MRN 12345, lab testlab).
//
// Even in demo mode we never store plaintext passwords: the admin
// password is generated randomly on first run, printed ONCE, and
// saved next to the database file (.demo-admin-password).
export async function initTestData() {
  if (String(process.env.VELTRUVIA_DEMO || '').trim().toLowerCase() !== 'true') {
    console.log('[db] Demo seeding disabled (set VELTRUVIA_DEMO=true to enable demo accounts).');
    return;
  }
  console.log('[demo-seed] VELTRUVIA_DEMO=true — seeding demo accounts...');

  // For doctor accounts (verified by crypto.js verifyPassword)
  function hashPassword(pwd) {
    const salt = randomBytes(16);
    const hash = pbkdf2Sync(String(pwd), salt, 210000, 64, 'sha512');
    return `pbkdf2$210000$${salt.toString('hex')}$${hash.toString('hex')}`;
  }
  // For patient/lab passwords (verified by verifyUiPassword in sync.js)
  function hashUiPassword(pwd) {
    const salt = randomBytes(16).toString('base64url');
    const hash = pbkdf2Sync(String(pwd), salt, 210000, 32, 'sha256').toString('base64');
    return `pbkdf2v2:210000:${salt}:${hash}`;
  }

  try {
    const docId = 'test-admin-doc';
    const labId = 'test-lab-001';

    // 1) Demo doctor account — random one-time password on first run
    const existingDoc = await db.prepare('SELECT id FROM users WHERE email = ?').get('test@example.com');
    if (!existingDoc) {
      const fsMod = await import('node:fs');
      const pwFile = join(dirname(config.dbPath || '.'), '.demo-admin-password');
      // VELTRUVIA_DEMO_PASSWORD pins the demo admin password (for automated
      // tests / throwaway sandboxes). Default remains a random one-time password.
      const fixedDemoPw = String(process.env.VELTRUVIA_DEMO_PASSWORD || '').trim();
      let adminPassword = fixedDemoPw || null;
      if (!adminPassword) {
        try { adminPassword = fsMod.readFileSync(pwFile, 'utf8').trim(); } catch {}
        if (!adminPassword) {
          adminPassword = 'vlt-' + randomBytes(9).toString('base64url');
          try { fsMod.writeFileSync(pwFile, adminPassword + '\n', { mode: 0o600 }); } catch {}
          console.warn('');
          console.warn('  ┌────────────────────────────────────────────────────────┐');
          console.warn('  │  DEMO admin account created: test@example.com          │');
          console.warn('  │  One-time password (saved to .demo-admin-password):    │');
          console.warn('  │      ' + adminPassword.padEnd(44) + '│');
          console.warn('  └────────────────────────────────────────────────────────┘');
          console.warn('');
        }
      }
      await db.prepare(
        'INSERT INTO users (id, email, password_hash, role, name_enc, active, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
      ).run(docId, 'test@example.com', hashPassword(adminPassword), 'admin', encryptPHI('Test Doctor'), 1, new Date().toISOString());
      console.log('[demo-seed] Created demo doctor account');
    } else {
      console.log('[demo-seed] Doctor test@example.com already exists');
    }

    // 2) Demo patient data (hash-only — no plaintext password stored)
    const existingPat = await db.prepare('SELECT k FROM kv_store WHERE k = ?').get('pat_12345');
    if (!existingPat) {
      const patientData = {
        mrn: '12345', name: 'Test Patient', dob: '1985-06-15',
        diag: 'Acute Lymphoblastic Leukemia (ALL)', docId, pass: hashUiPassword('testpat123'),
      };
      await db.prepare(
        'INSERT INTO kv_store (owner_id, k, v_enc, updated_at) VALUES (?, ?, ?, ?)'
      ).run(docId, 'pat_12345', encryptPHI(patientData), new Date().toISOString());
      console.log('[demo-seed] Created demo patient account (MRN 12345)');
    } else {
      console.log('[demo-seed] Patient MRN=12345 already exists');
    }

    // 3) Demo lab account
    const labKey = `lab_${docId}_${labId}`;
    const existingLab = await db.prepare('SELECT k FROM kv_store WHERE k = ?').get(labKey);
    if (!existingLab) {
      const labData = {
        name: 'Test Lab', username: 'testlab', password: hashUiPassword('testlab123'),
        labId, docId,
      };
      await db.prepare(
        'INSERT INTO kv_store (owner_id, k, v_enc, updated_at) VALUES (?, ?, ?, ?)'
      ).run(docId, labKey, encryptPHI(labData), new Date().toISOString());
      console.log('[demo-seed] Created demo lab account (testlab)');
    } else {
      console.log('[demo-seed] Lab testlab already exists');
    }

    // 4) Also write demo patient/lab to shared JSON store so Patient/Lab apps can login
    //    SECURITY: hash only — never a plaintext password field.
    //    v2.5: store is AES-256-GCM encrypted (lib/json-stores.js); read()
    //    transparently migrates any legacy plaintext file, and write() never
    //    recreates one — so the demo seed no longer resurrects plaintext PHI.
    try {
      const { createEncryptedStore } = await import('../lib/json-stores.js');
      const pstore = createEncryptedStore('patient-store.json', { label: 'demo-seed-store' });
      const store = pstore.read();
      if (!store['12345']) {
        store['12345'] = {
          mrn: '12345', name: 'Test Patient', dob: '1985-06-15',
          diag: 'Acute Lymphoblastic Leukemia (ALL)',
          pass: hashUiPassword('testpat123'),
          docId, _ownerId: docId, _savedAt: new Date().toISOString(),
        };
      }
      if (!store['lab_testlab']) {
        store['lab_testlab'] = {
          labId, username: 'testlab',
          name: 'Test Lab', password: hashUiPassword('testlab123'),
          docId, _ownerId: docId, _savedAt: new Date().toISOString(),
        };
      }
      pstore.write(store);
      console.log('[demo-seed] Patient/Lab entries written to encrypted patient store');
    } catch (e) {
      console.warn('[demo-seed] patient store write skipped:', e.message);
    }

    console.log('[demo-seed] Demo data ready.');
  } catch (e) {
    console.error('[demo-seed] Error:', e.message);
  }
}

export async function writeAudit({ actorId, actorRole, action, targetId, detail, ip }) {
  const now = new Date().toISOString();
  const auditId = randomToken(12);

  // Write to database (primary storage)
  await db.prepare(
    'INSERT INTO audit_log (id, actor_id, actor_role, action, target_id, detail_enc, ip, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  ).run(
    auditId, actorId || null, actorRole || null, action,
    targetId || null, detail ? encryptPHI(detail) : null, ip || null,
    now
  );
  
  // Record on blockchain (async, non-blocking). The module lazy-initializes
  // its file backend on first use, so no connected-check is needed here.
  try {
    const blockchain = (await import('../blockchain/index.js')).default;
    blockchain.recordAudit({
      record: { actorId, actorRole, action, targetId, timestamp: now },
      action,
      targetId: targetId || actorId || 'unknown',
      actorId
    }).catch(err => console.error('[blockchain] Audit failed:', err.message));
  } catch (err) {
    // Blockchain not available, continue without it
  }

  // Optional external sink (AUDIT_WEBHOOK_URL). Fire-and-forget by design: the
  // row above is the record, the forward is a second copy. A sink that is down
  // or slow must never delay or fail the request that produced the event.
  try {
    const { enqueueAuditEvent } = await import('../audit-sink.js');
    enqueueAuditEvent({
      id: auditId, ts: now, actorId: actorId || null, actorRole: actorRole || null,
      action, targetId: targetId || null, ip: ip || null,
    });
  } catch { /* sink module unavailable — the row is already written */ }
}
