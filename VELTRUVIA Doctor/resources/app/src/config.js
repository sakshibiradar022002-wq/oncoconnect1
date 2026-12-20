// Central configuration. All secrets come from environment variables.
// Never hard-code secrets. On a cloud host, set these in the dashboard.

import crypto from 'node:crypto';


function required(name) {
  const val = process.env[name];
  if (val === undefined) {
    const msg = 'Missing required environment variable: ' + name;
    console.error('[FATAL] ' + msg);
    throw new Error(msg);
  }
  return val;
}

// In development we auto-generate ephemeral secrets so the app boots.
// In production (NODE_ENV=production) they MUST be provided, or we refuse to start.
const isProd = process.env.NODE_ENV === 'production';

function secret(name, bytes = 32) {
  if (process.env[name]) return process.env[name];
  if (isProd) return required(name); // hard-fail in prod
  const generated = crypto.randomBytes(bytes).toString('hex');
  console.warn(`[dev] ${name} not set — generated an ephemeral one. Sessions reset on restart.`);
  return generated;
}

// ── Boot-time environment validation ──────────────────────────────
// Warns about missing or misconfigured variables at startup.
// Required vars throw in production; recommended vars log a warning.
const _envWarnings = [];
function _checkEnv(name, { required = false, hint = '' } = {}) {
  const val = process.env[name];
  if (!val || val.trim() === '') {
    if (required && isProd) {
      throw new Error(`Missing required environment variable: ${name}${hint ? ' — ' + hint : ''}`);
    }
    if (required) {
      _envWarnings.push(`[dev] ${name} not set${hint ? ' — ' + hint : ''}`);
    }
    return false;
  }
  return true;
}

// Recommended vars (critical vars JWT_SECRET/PHI_ENCRYPTION_KEY are validated above by secret()/phiKeyHex()).

// Recommended for production deployments
if (isProd) {
  if (!process.env.EMAIL_FROM && !process.env.SMTP_FROM) {
    _envWarnings.push('[warn] Neither EMAIL_FROM nor SMTP_FROM is set — outbound email will fail');
  }
  if (!process.env.VAPID_PUBLIC_KEY || !process.env.VAPID_PRIVATE_KEY) {
    _envWarnings.push('[warn] VAPID keys not set — web push notifications disabled');
  }
  if (!process.env.CLINIC_NAME) {
    _envWarnings.push('[warn] CLINIC_NAME not set — reports will show default clinic name');
  }
}

// Log warnings after a short delay so they appear after startup banner
setTimeout(() => {
  for (const w of _envWarnings) console.warn(w);
}, 100);

export const config = {
  // `|| 3000` also rescues PORT=0 (empty/0 must not yield an ephemeral port).
  port: parseInt(process.env.PORT || '3000', 10) || 3000,
  isProd,

  // Network binding: 127.0.0.1 by default (LAN/private data stays local).
  // Opt in to exposure with HOST=0.0.0.0 when deliberately sharing on a LAN.
  host: process.env.HOST || '127.0.0.1',

  // Secret used to sign session JWTs.
  jwtSecret: secret('JWT_SECRET'),

  // Master key used to encrypt PHI columns at rest (AES-256-GCM).
  // The AES-256 master key. Preferred: a 64-char hex string (32 bytes),
  //   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
  // But ANY sufficiently long secret works too — if the value is not exactly
  // 64 hex chars, a 32-byte key is derived from it deterministically via
  // SHA-256. This lets managed hosts (Render/Railway) auto-generate the secret
  // with no format constraints, while an existing 64-hex key is used verbatim
  // (so already-encrypted data stays readable). The same secret always yields
  // the same key, so data survives restarts.
  phiKeyHex: (() => {
    const k = process.env.PHI_ENCRYPTION_KEY;
    if (k) {
      if (/^[0-9a-fA-F]{64}$/.test(k)) return k;              // exact hex key
      if (k.length >= 16) return crypto.createHash('sha256').update(k).digest('hex'); // derive
      throw new Error('PHI_ENCRYPTION_KEY is too short');
    }
    if (isProd) return required('PHI_ENCRYPTION_KEY');
    const gen = crypto.randomBytes(32).toString('hex');
    console.warn('[dev] PHI_ENCRYPTION_KEY not set — generated ephemeral. Encrypted data will be unreadable after restart.');
    return gen;
  })(),

  // Session lifetime, split into three numbers because one was doing three jobs.
  //
  // A browser session on a clinic workstation is now capped in minutes: 30
  // minutes idle, 12 hours absolute. That is the clinical baseline (a stolen
  // unlocked laptop used to hold a valid session for a week).
  //
  // “Stay logged in” survives only where the product promised it — the desktop
  // software (Electron user agent) and the native apps (x-veltruvia-native) —
  // and those keep the long, sliding 7-day TTL.
  sessionIdleMinutes: parseInt(process.env.SESSION_IDLE_MIN || '30', 10),
  sessionAbsoluteMinutes: parseInt(process.env.SESSION_ABSOLUTE_MIN || '720', 10),
  sessionTtlMinutes: parseInt(process.env.SESSION_TTL_MIN || '10080', 10),

  // Path to the SQLite database file.
  // If DB_EPHEMERAL=true, uses :memory: (for testing/preview, data lost on restart)
  // In Electron, store DB in the user's data directory. Otherwise use local file or :memory:
  dbPath: (() => {
    if (process.env.DB_EPHEMERAL === 'true') return ':memory:';
    if (process.env.DB_PATH) return process.env.DB_PATH;

    return './chemocure.db';
  })(),

  // Whether a login counts as “stay logged in” (desktop software + native
  // apps) instead of a capped clinical browser session.
  isStayLoggedInClient(userAgent, nativeHeader, bodyFlag) {
    if (bodyFlag === true) return true;
    if (String(nativeHeader || '') === '1') return true;
    return /Electron/i.test(String(userAgent || ''));
  },

  // Password hashing cost (PBKDF2 iterations).
  pbkdf2Iterations: 210000,

  // When true, doctor accounts after the first one start deactivated and an
  // admin must set users.active = 1 before they can sign in.
  requireDoctorApproval: process.env.REQUIRE_DOCTOR_APPROVAL === 'true',

  // When true, an account in privilegedRoles cannot use the API until TOTP is
  // enrolled: login succeeds but the session is marked enrolment-pending and
  // only the enrolment endpoints (plus logout) answer. Off by default because
  // switching it on locks out every account that has not enrolled yet — that
  // is a deployment decision, not a silent upgrade.
  requirePrivileged2fa: process.env.REQUIRE_PRIVILEGED_2FA === 'true',
  privilegedRoles: ['doctor', 'admin', 'specialist'],

  // Optional external audit sink (risk S6). Empty = no forwarding. The
  // webhook receives one JSON object per audit event, HMAC-SHA256 signed in
  // the X-Veltruvia-Signature header when a secret is configured.
  auditWebhookUrl: process.env.AUDIT_WEBHOOK_URL || '',
  auditWebhookSecret: process.env.AUDIT_WEBHOOK_SECRET || '',
};
