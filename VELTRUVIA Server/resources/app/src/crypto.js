// All cryptographic primitives in one place.
// - Passwords: PBKDF2-SHA512 with per-user salt (never reversible).
// - PHI at rest: AES-256-GCM authenticated encryption with per-record IV.

import crypto from 'node:crypto';
import { config } from './config.js';

// ── PHI key ring ──────────────────────────────────────────────────
// Supports PHI_KEYS env var: "v1:hexkey1,v2:hexkey2" for key rotation.
// Falls back to single PHI_ENCRYPTION_KEY (treated as v1).
// Decrypt by the blob's version prefix; encrypt with the newest key.

function parsePhiKeys() {
  const ring = {};
  const envKeys = process.env.PHI_KEYS;
  if (envKeys) {
    for (const pair of envKeys.split(',')) {
      const [ver, hex] = pair.trim().split(':');
      if (ver && hex && /^[0-9a-fA-F]{64}$/.test(hex)) {
        ring[ver.trim()] = Buffer.from(hex.trim(), 'hex');
      }
    }
  }
  // Fallback: single key from config
  if (Object.keys(ring).length === 0) {
    ring['v1'] = Buffer.from(config.phiKeyHex, 'hex');
  }
  return ring;
}

const PHI_KEYS = parsePhiKeys();
// Newest key = highest version number
const PHI_KEY_VERSIONS = Object.keys(PHI_KEYS).sort();
const PHI_KEY_NEWEST = PHI_KEY_VERSIONS[PHI_KEY_VERSIONS.length - 1];
const PHI_KEY = PHI_KEYS[PHI_KEY_NEWEST];

// Export for re-encryption scripts
export function getPhiKeys() { return { ...PHI_KEYS }; }
export function getPhiKeyVersions() { return [...PHI_KEY_VERSIONS]; }
export function getNewestPhiKeyVersion() { return PHI_KEY_NEWEST; }

// ── Password hashing ──────────────────────────────────────────────
//
// Two formats are accepted, one is written:
//
//   argon2id$v=19$m=<KiB>,t=<passes>,p=<lanes>$<salt_hex>$<hash_hex>   (preferred)
//   pbkdf2$<iterations>$<salt_hex>$<hash_hex>                          (legacy)
//
// argon2id comes from @noble/hashes — pure JS, MIT, no native build. It is a
// regular dependency, so it ships in production; if it is ever unavailable the
// module falls back to PBKDF2 rather than failing login entirely. Existing
// pbkdf2 hashes still verify and are upgraded on the next successful login
// (verifyPassword returns needsRehash: true), so no migration script is needed.

let argon2id = null;
try {
  ({ argon2id } = await import('@noble/hashes/argon2'));
} catch {
  console.warn('[crypto] @noble/hashes/argon2 unavailable — password hashing stays on PBKDF2');
}

// OWASP 2024 baseline for argon2id: 19 MiB memory, 2 passes, 1 lane.
const ARGON2_OPTS = { m: 19456, t: 2, p: 1 };

export function argon2Available() { return Boolean(argon2id); }

function hashArgon2(plain) {
  const salt = crypto.randomBytes(16);
  const hash = argon2id(Buffer.from(String(plain), 'utf8'), salt, ARGON2_OPTS);
  return `argon2id$v=19$m=${ARGON2_OPTS.m},t=${ARGON2_OPTS.t},p=${ARGON2_OPTS.p}$${salt.toString('hex')}$${Buffer.from(hash).toString('hex')}`;
}

function verifyArgon2(plain, stored) {
  const parts = stored.split('$');
  // argon2id $ v=19 $ m=..,t=..,p=.. $ salt $ hash
  if (parts.length !== 5) return { ok: false, needsRehash: false };
  const params = Object.fromEntries(parts[2].split(',').map(kv => kv.split('=')));
  const opts = { m: +params.m, t: +params.t, p: +params.p };
  if (!opts.m || !opts.t || !opts.p) return { ok: false, needsRehash: false };
  const salt = Buffer.from(parts[3], 'hex');
  const expected = Buffer.from(parts[4], 'hex');
  const actual = Buffer.from(argon2id(Buffer.from(String(plain), 'utf8'), salt, opts));
  const ok = actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
  // Rehash when the stored cost is below the current baseline.
  const needsRehash = ok && (opts.m < ARGON2_OPTS.m || opts.t < ARGON2_OPTS.t);
  return { ok, needsRehash };
}

export function hashPassword(plain) {
  if (argon2id) return hashArgon2(plain);
  const salt = crypto.randomBytes(16);
  const hash = crypto.pbkdf2Sync(plain, salt, config.pbkdf2Iterations, 64, 'sha512');
  // Stored format: pbkdf2$iterations$salt_hex$hash_hex
  return `pbkdf2$${config.pbkdf2Iterations}$${salt.toString('hex')}$${hash.toString('hex')}`;
}

export function verifyPassword(plain, stored) {
  if (!stored) return { ok: false, needsRehash: false };
  if (stored.startsWith('argon2id$')) {
    if (!argon2id) return { ok: false, needsRehash: false }; // cannot verify without the module
    return verifyArgon2(plain, stored);
  }
  if (!stored.startsWith('pbkdf2$')) return { ok: false, needsRehash: false };
  const [, iterStr, saltHex, hashHex] = stored.split('$');
  const iterations = parseInt(iterStr, 10);
  const salt = Buffer.from(saltHex, 'hex');
  const expected = Buffer.from(hashHex, 'hex');
  const actual = crypto.pbkdf2Sync(plain, salt, iterations, expected.length, 'sha512');
  const ok = actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
  // Upgrade a legacy PBKDF2 hash to argon2id (when available) or to a higher
  // PBKDF2 cost. This is what makes the migration zero-touch.
  const needsRehash = ok && (Boolean(argon2id) || iterations < config.pbkdf2Iterations);
  return { ok, needsRehash };
}

// Rehash a password with the current algorithm and cost.
export function rehashPassword(plain) {
  return hashPassword(plain);
}

// ── TOTP (RFC 6238) — dependency-free, for doctor 2FA ─────────────

const B32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function generateTotpSecret(bytes = 20) {
  const buf = crypto.randomBytes(bytes);
  let bits = 0, value = 0, out = '';
  for (const byte of buf) {
    value = (value << 8) | byte; bits += 8;
    while (bits >= 5) { out += B32_ALPHABET[(value >>> (bits - 5)) & 31]; bits -= 5; }
  }
  if (bits > 0) out += B32_ALPHABET[(value << (5 - bits)) & 31];
  return out;
}

function base32Decode(str) {
  let bits = 0, value = 0; const out = [];
  for (const ch of str.replace(/=+$/, '').toUpperCase()) {
    const idx = B32_ALPHABET.indexOf(ch);
    if (idx === -1) continue;
    value = (value << 5) | idx; bits += 5;
    if (bits >= 8) { out.push((value >>> (bits - 8)) & 0xff); bits -= 8; }
  }
  return Buffer.from(out);
}

function totpCode(secret, counter) {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(counter));
  const hmac = crypto.createHmac('sha1', base32Decode(secret)).update(msg).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code = ((hmac[offset] & 0x7f) << 24 | hmac[offset + 1] << 16 | hmac[offset + 2] << 8 | hmac[offset + 3]) % 1e6;
  return String(code).padStart(6, '0');
}

// Accepts the current 30s window ± 1 to absorb clock drift, and returns the
// time step that matched (or null). Callers that need 2FA codes to be
// single-use store the returned step and refuse anything <= it — otherwise
// one observed code logs in repeatedly for the whole ~90s drift window.
export function verifyTotpCounter(secret, code) {
  if (!/^\d{6}$/.test(String(code || ''))) return null;
  const counter = Math.floor(Date.now() / 30000);
  for (const c of [counter - 1, counter, counter + 1]) {
    const expected = Buffer.from(totpCode(secret, c));
    const given = Buffer.from(String(code));
    if (expected.length === given.length && crypto.timingSafeEqual(expected, given)) return c;
  }
  return null;
}

// Accepts the current 30s window ± 1 to absorb clock drift.
export function verifyTotp(secret, code) {
  return verifyTotpCounter(secret, code) !== null;
}

// ── PHI encryption at rest (AES-256-GCM) ──────────────────────────

// Encrypts any JS value (object/string/number) → compact string blob.
// Format: v1.<iv_b64>.<tag_b64>.<ciphertext_b64>
export function encryptPHI(value) {
  if (value === null || value === undefined) return null;
  const plaintext = Buffer.from(JSON.stringify(value), 'utf8');
  const iv = crypto.randomBytes(12); // GCM standard IV size
  const cipher = crypto.createCipheriv('aes-256-gcm', PHI_KEY, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${PHI_KEY_NEWEST}.${iv.toString('base64')}.${tag.toString('base64')}.${ciphertext.toString('base64')}`;
}

export function decryptPHI(blob) {
  if (!blob) return null;
  try {
    const [version, ivB64, tagB64, ctB64] = blob.split('.');
    const key = PHI_KEYS[version];
    if (!key) throw new Error('Unknown PHI blob version: ' + version);
    const iv = Buffer.from(ivB64, 'base64');
    const tag = Buffer.from(tagB64, 'base64');
    const ct = Buffer.from(ctB64, 'base64');
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    const plaintext = Buffer.concat([decipher.update(ct), decipher.final()]);
    return JSON.parse(plaintext.toString('utf8'));
  } catch {
    // Authentication failure = tampered or wrong key. Never leak details.
    return null;
  }
}

// Returns the version prefix of a PHI blob (e.g. "v1", "v2").
export function phiBlobVersion(blob) {
  if (!blob) return null;
  const dot = blob.indexOf('.');
  return dot > 0 ? blob.slice(0, dot) : null;
}

// ── Random identifiers ────────────────────────────────────────────

export function randomToken(bytes = 24) {
  return crypto.randomBytes(bytes).toString('base64url');
}

export function generateMRN() {
  // Human-readable, collision-resistant. e.g. MRN-7F3K9Q2M
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const buf = crypto.randomBytes(8);
  let out = '';
  for (const b of buf) out += chars[b % chars.length];
  return `MRN-${out}`;
}

export function generatePassword(len = 16) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#$%';
  const buf = crypto.randomBytes(len);
  let out = '';
  for (const b of buf) out += chars[b % chars.length];
  return out;
}
