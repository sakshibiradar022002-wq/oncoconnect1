// Authentication (JWT in httpOnly cookie) + server-side revocable sessions + RBAC.

import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { db } from '../db/index.js';
import { randomToken } from '../crypto.js';

const COOKIE_NAME = 'cc_session';

// The only endpoints a twoFactorPending (enrolment-only) session may reach.
// Exact match on the path without its query string — no prefix matching, so a
// future route cannot inherit an exemption by accident.
const ENROLMENT_PATHS = new Set([
  '/api/auth/totp/setup',
  '/api/auth/totp/enable',
  '/api/auth/logout',
  '/api/health',
]);

// ── Issue a session ───────────────────────────────────────────────
// Returns { jti, token } — the token lets native apps (Capacitor APKs)
// authenticate via the Authorization header where cookies aren't ideal.
//
// Two lifetimes, one promise each:
//   clinical browser  → sessionAbsoluteMinutes hard cap (12 h), idle-killed
//                       after sessionIdleMinutes (30 min) without a request
//   stay logged in    → sessionTtlMinutes (7 days), sliding refresh, no idle cap
//                       (desktop software + native apps only)
export async function createSession(res, { subjectId, subjectType, role, stayLoggedIn, twoFactorPending } = {}) {
  const jti = randomToken(16);
  const now = new Date();
  // Callers may decide explicitly; otherwise the client decides: the desktop
  // software (Electron) and native apps asked for “stay logged in”, a browser
  // did not. Every login path inherits the same rule this way.
  const req = res.req;
  const stay = stayLoggedIn !== undefined
    ? Boolean(stayLoggedIn)
    : config.isStayLoggedInClient(
      req?.headers?.['user-agent'],
      req?.headers?.['x-veltruvia-native'],
      req?.body?.stayLoggedIn,
    );
  const lifetimeMinutes = stay ? config.sessionTtlMinutes : config.sessionAbsoluteMinutes;
  const expires = new Date(now.getTime() + lifetimeMinutes * 60 * 1000);
  // Opportunistic cleanup so the table doesn't grow forever.
  await db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(now.toISOString());

  await db.prepare(`
    INSERT INTO sessions (id, subject_id, subject_type, role, created_at, expires_at, revoked, last_activity, stay_logged_in)
    VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)
  `).run(jti, subjectId, subjectType, role, now.toISOString(), expires.toISOString(), now.toISOString(), stay ? 1 : 0);

  // `p2fa` marks a session that may only be used to enrol in TOTP. It lives in
  // the signed token, so a client cannot clear it by editing a request.
  const token = jwt.sign(
    { sub: subjectId, type: subjectType, role, jti, p2fa: twoFactorPending ? 1 : 0 },
    config.jwtSecret,
    { expiresIn: `${lifetimeMinutes}m`, algorithm: 'HS256' }
  );

  // NOTE: `partitioned: true` (CHIPS) is deliberately NOT set. The CHIPS
  // spec requires the Secure attribute, and browsers silently drop
  // Secure-partitioned cookies delivered over plain HTTP — which is how
  // the Electron desktop apps serve the UI by default. With partitioned
  // set, login succeeded but the session cookie was never persisted, so
  // every subsequent request 401'd (masked by the localStorage fallback).
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,                 // JS cannot read it → XSS-resistant
    secure: config.isProd,          // HTTPS-only in production
    sameSite: 'strict',             // CSRF mitigation (stricter than lax)
    maxAge: lifetimeMinutes * 60 * 1000,
    path: '/',
    priority: 'high',               // Ensure cookie is sent early
  });

  return { jti, token, expiresAt: expires.toISOString(), stayLoggedIn: stay, lifetimeMinutes };
}

// ── Revoke (logout) ───────────────────────────────────────────────
export async function revokeSession(jti) {
  await db.prepare('UPDATE sessions SET revoked = 1 WHERE id = ?').run(jti);
}

// ── Revoke every session a subject holds ─────────────────────────
// Used when a credential changes: a password reset that leaves other devices
// signed in is not a rotation. Returns how many live sessions were killed so
// the caller can report it honestly.
export async function revokeAllSessions(subjectId) {
  const r = await db.prepare('UPDATE sessions SET revoked = 1 WHERE subject_id = ? AND revoked = 0').run(subjectId);
  return r?.changes || 0;
}

export function clearSessionCookie(res) {
  res.clearCookie(COOKIE_NAME, { path: '/' });
}

// ── Verify on each request ────────────────────────────────────────
// Clinical sessions (browser, no “stay logged in”) are idle-killed after
// SESSION_IDLE_MIN minutes and hard-capped at SESSION_ABSOLUTE_MIN. Only
// stay-logged-in sessions (desktop software, native apps) slide, and only
// those get the long TTL. A stolen unlocked workstation cookie is now useful
// for 30 idle minutes, not 7 idle days.

// Sliding refresh for stay-logged-in sessions: past ⅔ of the lifetime, mint a
// fresh JWT and extend the DB row so an actively-used app never sees a 401.
const REFRESH_THRESHOLD_MS = ((config.sessionTtlMinutes || 10080) * 60 * 1000) * (2 / 3); // ⅔ of lifetime
const REFRESH_COOLDOWN_MS = 60 * 60 * 1000; // at most once/hour per session
const recentRefresh = new Map(); // jti → last refresh ts (in-memory only)

export async function authenticate(req, res, next) {
  // Cookie first (desktop apps + browser UI), then Authorization: Bearer
  // (native mobile apps — Capacitor WebView can't rely on httpOnly cookies).
  const token = req.cookies?.[COOKIE_NAME]
    || (String(req.headers.authorization || '').match(/^Bearer\s+(.+)$/i)?.[1] ?? null);
  if (!token) return res.status(401).json({ error: 'Not authenticated' });

  let payload;
  try {
    // Algorithm pinned: without this, an attacker-crafted token could name a
    // different algorithm (e.g. 'none' family tricks in older libs).
    payload = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
  } catch {
    return res.status(401).json({ error: 'Invalid or expired session' });
  }

  // Check the session still exists and isn't revoked/expired server-side.
  const session = await db.prepare('SELECT * FROM sessions WHERE id = ?').get(payload.jti);
  if (!session || session.revoked) {
    return res.status(401).json({ error: 'Session revoked' });
  }
  if (new Date(session.expires_at) < new Date()) {
    return res.status(401).json({ error: 'Session expired' });
  }

  const stayLoggedIn = Number(session.stay_logged_in) === 1;

  // Idle cap applies to clinical browser sessions only. Revoking the row (not
  // just refusing the token) means a captured cookie cannot outlive the idle
  // window by replaying it later.
  if (!stayLoggedIn && config.sessionIdleMinutes > 0) {
    const lastSeen = new Date(session.last_activity || session.created_at).getTime();
    if (Date.now() - lastSeen > config.sessionIdleMinutes * 60 * 1000) {
      await db.prepare('UPDATE sessions SET revoked = 1 WHERE id = ?').run(payload.jti).catch(() => {});
      return res.status(401).json({ error: 'Session idle timeout', code: 'idle_timeout' });
    }
  }

  // Sliding refresh keeps stay-logged-in clients signed in (see above).
  const created = new Date(session.created_at).getTime();
  if (stayLoggedIn
      && Date.now() - created > REFRESH_THRESHOLD_MS
      && Date.now() - (recentRefresh.get(payload.jti) || 0) > REFRESH_COOLDOWN_MS) {
    const now = new Date();
    const expires = new Date(now.getTime() + config.sessionTtlMinutes * 60 * 1000);
    const fresh = jwt.sign(
      { sub: payload.sub, type: payload.type, role: payload.role, jti: payload.jti, p2fa: payload.p2fa ? 1 : 0 },
      config.jwtSecret,
      { expiresIn: `${config.sessionTtlMinutes}m`, algorithm: 'HS256' }
    );
    await db.prepare('UPDATE sessions SET expires_at = ?, last_activity = ? WHERE id = ?')
      .run(expires.toISOString(), now.toISOString(), payload.jti).catch(() => {});
    recentRefresh.set(payload.jti, Date.now());
    if (recentRefresh.size > 4096) recentRefresh.clear();
    // Cookie clients pick the new value up automatically; native apps can't
    // take cookies — hand the fresh token back in a response header so
    // mobile-api.js swaps it in (same jti, extended expiry). Without this,
    // mobile users hit a hard 401 after 30 days no matter how often they
    // used the app.
    if (String(req.headers['x-veltruvia-native'] || '') === '1') {
      res.setHeader('X-Veltruvia-Refreshed-Token', fresh);
    }
    res.cookie(COOKIE_NAME, fresh, {
      httpOnly: true,
      secure: config.isProd,
      sameSite: 'strict',
      maxAge: config.sessionTtlMinutes * 60 * 1000,
      path: '/',
      priority: 'high',
    });
  }

  // Touch last_activity — this is what the idle cap measures, so it must be
  // written only for requests that actually authenticated.
  await db.prepare('UPDATE sessions SET last_activity = ? WHERE id = ?')
    .run(new Date().toISOString(), payload.jti).catch(() => {});

  req.auth = {
    subjectId: payload.sub,
    subjectType: payload.type,   // 'user' | 'patient'
    role: payload.role,          // 'doctor' | 'lab' | 'admin' | 'patient'
    jti: payload.jti,
    twoFactorPending: payload.p2fa === 1,
  };

  // A privileged account that has not enrolled in TOTP reaches exactly the
  // endpoints needed to enrol, and nothing else. The block is inside
  // authenticate (not a router) so no route can be added later that forgets
  // about it; the allowlist is the only way past.
  if (req.auth.twoFactorPending) {
    const url = String(req.originalUrl || '').split('?')[0];
    const allowed = ENROLMENT_PATHS.has(url);
    if (!allowed) {
      return res.status(403).json({
        error: 'Two-factor authentication must be enabled before this account can be used.',
        code: 'TOTP_ENROLMENT_REQUIRED',
      });
    }
  }
  next();
}

// ── Role gate ─────────────────────────────────────────────────────
// requireAuth is the default authentication gate (alias for authenticate).
// Mounted by default on the router; public routes are listed explicitly.
export const requireAuth = authenticate;

// True when the signed-in user holds the admin role.
export function isAdmin(req) {
  return req.auth?.role === 'admin';
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.auth) return res.status(401).json({ error: 'Not authenticated' });
    if (!roles.includes(req.auth.role)) {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }
    next();
  };
}
