#!/usr/bin/env node
// Certificate expiry check — run: node scripts/check-cert-expiry.mjs
//
// Reports when the signing material expires so a release never fails because
// the key quietly lapsed. Reads CERTIFICATE METADATA ONLY: passwords are taken
// from the environment (keytool -storepass:env / openssl -passin env:) and are
// never printed, echoed or written to disk here.
//
//   VELTRUVIA_KEYSTORE           path to the Android keystore (optional)
//   VELTRUVIA_KEYSTORE_PASSWORD  its store password (env only)
//   CSC_LINK                     path to the Windows PFX (optional)
//   CSC_KEY_PASSWORD             the PFX password (env only)
//   CERT_WARN_DAYS               warning threshold, default 30
//
// Exit codes: 0 = all good (warnings allowed), 1 = a cert is expired or
// unreadable, 2 = nothing configured. Missing tools are reported, not fatal.
// Pass --strict to also fail when a cert is inside the warning window.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';

const strict = process.argv.includes('--strict');
const warnDays = Number(process.env.CERT_WARN_DAYS || 30) || 30;
const DAY = 86_400_000;

const notice = msg => console.log(`::notice::${msg}`);
const warn = msg => console.log(`::warning::${msg}`);
const error = msg => console.log(`::error::${msg}`);

function run(cmd, args, { input, env } = {}) {
  const r = spawnSync(cmd, args, {
    encoding: 'utf8',
    input,
    env: { ...process.env, LC_ALL: 'C', LANG: 'C', ...env },
    maxBuffer: 8 * 1024 * 1024,
  });
  return { ok: r.status === 0, out: (r.stdout || '') + (r.stderr || '') };
}

function report(label, endDate, extra = '') {
  if (!endDate || Number.isNaN(endDate.getTime())) {
    error(`${label}: could not parse an expiry date`);
    return false;
  }
  const days = Math.floor((endDate.getTime() - Date.now()) / DAY);
  const iso = endDate.toISOString().slice(0, 10);
  const suffix = extra ? ` (${extra})` : '';
  if (days < 0) {
    error(`EXPIRED ${label} expired on ${iso}${suffix} — replace it before the next release`);
    return false;
  }
  if (days <= warnDays) {
    warn(`${label} expires in ${days} day(s) on ${iso}${suffix} — rotate it`);
    return !strict;
  }
  console.log(`✅ ${label} valid until ${iso}${suffix} (${days} days left)`);
  return true;
}

// ── Android keystore (JKS/PKCS12) ────────────────────────────────
function checkKeystore(path, password) {
  if (!path && !password) {
    notice('Android keystore not configured (VELTRUVIA_KEYSTORE) — skipped');
    return true;
  }
  if (!existsSync(path)) {
    warn(`Android keystore not found at ${path || '(empty path)'} — skipped`);
    return true;
  }
  if (!password) {
    warn('VELTRUVIA_KEYSTORE_PASSWORD not set — cannot read keystore expiry');
    return true;
  }
  if (!run('keytool', ['-help']).ok) {
    warn('keytool not on PATH (install a JDK) — keystore expiry not checked');
    return true;
  }
  // -storepass:env keeps the password off the command line and out of logs.
  const r = run('keytool', ['-list', '-v', '-keystore', path, '-storepass:env', 'VELTRUVIA_KEYSTORE_PASSWORD']);
  if (!r.ok) {
    error(`Android keystore ${path}: keytool failed (wrong password or unreadable file)`);
    return false;
  }
  const dates = [...r.out.matchAll(/until:\s*(.+)/g)]
    .map(m => new Date(m[1].trim()))
    .filter(d => !Number.isNaN(d.getTime()));
  if (dates.length === 0) {
    error(`Android keystore ${path}: no "Valid ... until:" line in keytool output`);
    return false;
  }
  const earliest = new Date(Math.min(...dates.map(d => d.getTime())));
  return report('Android keystore', earliest, `${dates.length} certificate(s)`);
}

// ── Windows code-signing PFX ────────────────────────────────────
function checkPfx(path, password) {
  if (!existsSync(path)) {
    notice(`No Windows PFX at ${path || 'CSC_LINK'} — signing cert expiry skipped`);
    return true;
  }
  if (!password) {
    warn('CSC_KEY_PASSWORD not set — cannot read PFX expiry');
    return true;
  }
  if (!run('openssl', ['version']).ok) {
    warn('openssl not on PATH — PFX expiry not checked');
    return true;
  }
  const p12 = run('openssl', ['pkcs12', '-in', path, '-nokeys', '-passin', 'env:CSC_KEY_PASSWORD']);
  if (!p12.ok || !p12.out.includes('BEGIN CERTIFICATE')) {
    error(`Windows PFX ${path}: could not read certificate (wrong password or unreadable file)`);
    return false;
  }
  const end = run('openssl', ['x509', '-noout', '-enddate'], { input: p12.out });
  const m = end.out.match(/notAfter=(.+)/);
  return report('Windows signing certificate', m ? new Date(m[1].trim()) : null);
}

const checks = [
  () => checkKeystore(process.env.VELTRUVIA_KEYSTORE || '', process.env.VELTRUVIA_KEYSTORE_PASSWORD || ''),
  () => checkPfx(process.env.CSC_LINK || '', process.env.CSC_KEY_PASSWORD || ''),
];

const results = checks.map(fn => {
  try { return fn(); } catch (err) {
    error(`expiry check crashed: ${err.message}`);
    return false;
  }
});

const configured =
  Boolean(process.env.VELTRUVIA_KEYSTORE || process.env.VELTRUVIA_KEYSTORE_PASSWORD) ||
  Boolean(process.env.CSC_LINK || process.env.CSC_KEY_PASSWORD);

if (!configured) {
  notice('No signing material configured (VELTRUVIA_KEYSTORE / CSC_LINK) — nothing to check');
  process.exit(2);
}
process.exit(results.every(Boolean) ? 0 : 1);
