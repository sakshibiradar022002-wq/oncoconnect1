// VELTRUVIA secure backend — the Express app.
//
// Exported without .listen() so the same app runs everywhere:
//   - src/server.js  starts a normal long-lived server (local, Docker, Render)
//   - api/index.js   exposes it as a serverless function (Vercel free tier)

import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { config } from './config.js';

// Server version, reported by /health (download page badge shows it).
const APP_VERSION = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'package.json'), 'utf8')).version;

// Build provenance. scripts/write-build-info.mjs writes src/build-info.json
// before electron-builder packs, so a released binary can prove which commit it
// came from: /health reports it, and scripts/check-parity.mjs fails the release
// when a running app disagrees with the tag's commit. Absent in a plain
// checkout (dev, tests), where commit is simply null — never guessed.
function readBuildInfo() {
  try {
    return JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'build-info.json'), 'utf8'));
  } catch {
    return null;
  }
}
const BUILD_INFO = readBuildInfo();
const APP_COMMIT = process.env.APP_COMMIT || BUILD_INFO?.commit || null;

import { initSchema, initTestData } from './db/index.js';
import { errorHandler } from './middleware/validate.js';
import { authenticate } from './middleware/auth.js';
import { securityMiddleware, sqlInjectionGuard, pathTraversalGuard, methodGuard, requestTimeout } from './middleware/security.js';
import { authRouter } from './routes/auth.js';
import { syncRouter, healLoginStoreFromKv } from './routes/sync.js';
import { adminRouter } from './routes/admin.js';
import { featureFlagsRouter } from './routes/feature-flags.js';
import { adminDashboardRouter } from './routes/admin-dashboard.js';
import { openapiRouter } from './routes/openapi.js';
import { teamRouter } from './routes/team.js';
import { pushRouter } from './routes/push.js';
import { emailRouter } from './routes/email.js';
import { scheduleRouter } from './routes/scheduling.js';
import { clinicalRouter, seedDrugInteractions } from './routes/clinical-support.js';
import { prescriptionRouter } from './routes/prescriptions.js';
import { clinicalFeaturesRouter, seedProtocols } from './routes/clinical-features.js';
import { clinicalScoringRouter } from './routes/clinical-scoring.js';
import { tumorBoardRouter } from './routes/tumor-board.js';
import { careOpsRouter } from './routes/care-ops.js';
import { interopRouter } from './routes/interop.js';
import { adminOpsRouter } from './routes/admin-ops.js';
import { telehealthRouter, startTelehealthCleanup } from './routes/telehealth.js';
import { emailOtpRouter } from './routes/email-otp.js';
import billingNccnHipaaRouter from './routes/billing-nccn-hipaa.js';
import { enhanceRouter } from './routes/enhancements.js';
import { imagesRouter } from './routes/images.js';
import { initPush } from './push.js';
import { observability, metricsSnapshot } from './observability.js';
import { initSentry, sentryRequestHandler, sentryErrorHandler } from './observability/sentry.js';
import { hl7Router } from './routes/hl7.js';
import { eprescribingRouter } from './routes/eprescribing.js';
import { fhirRouter } from './routes/fhir.js';
import { consentRouter } from './routes/hipaa-consent.js';
import { breachRouter } from './routes/breach-notification.js';
import { blockchainRouter } from './routes/blockchain.js';
import { db } from './db/index.js';
import { activeImpl } from './db/adapter.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

// Ensure DB & tables exist before serving.
await initSchema();
await initTestData(); // Auto-populate test data if using ephemeral DB
// Rebuild patient/lab login entries that are still in the synced records but
// missing from patient-store (for example after a restore).
try { await healLoginStoreFromKv(); } catch { /* non-fatal */ }
await initPush();
await seedDrugInteractions();
await seedProtocols();
startTelehealthCleanup();
initSentry(); // Initialize error tracking (no-op if SENTRY_DSN not set)

// Blockchain is now handled by electron/blockchain.js (shared chain)

const app = express();
app.set('trust proxy', 1); // needed for correct req.ip behind cloud proxies

// ── Error tracking (Sentry) ────────────────────────────────────────
app.use(sentryRequestHandler()); // Capture request metadata

// ── Security headers ──────────────────────────────────────────────
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      // All page scripts are external files (js/, js/page/) — no inline
      // scripts, no inline event handlers. Both unsafe-inline vectors are gone.
      scriptSrc: ["'self'"],
      // Fonts are self-hosted under /fonts/ (no third-party CDN dependency).
      styleSrc: ["'self'", "'unsafe-inline'"],
      fontSrc: ["'self'"],
      // All QR codes (2FA otpauth, download-page pairing) are rendered
      // LOCALLY via the vendored qrcode-generator lib (js/vendor/) — a
      // remote QR service would receive the server address and, worse,
      // the TOTP secret. No third-party QR host in the CSP anymore.
      imgSrc: ["'self'", 'data:', 'blob:'],
      // api.emailjs.com: the EmailJS fallback sender XHRs there — without
      // this entry the browser silently blocks every EmailJS send.
      // api.github.com: the download page's "latest release" badge.
      connectSrc: ["'self'", 'https://api.emailjs.com', 'https://api.github.com'],
      manifestSrc: ["'self'"],
      workerSrc: ["'self'"],
    },
  },
  // v2.8: the last open ZAP finding — no Cross-Origin-Embedder-Policy on the
  // HTML responses. require-corp is safe here because every asset is
  // same-origin (self-hosted fonts, vendored scripts, local QR generator), and
  // the two cross-origin calls the UI makes (api.github.com, api.emailjs.com)
  // are CORS fetches, which COEP allows. Images come from 'self', data: and
  // blob:. If a future screen needs a third-party embed, it must send
  // Cross-Origin-Resource-Policy itself.
  crossOriginEmbedderPolicy: { policy: 'require-corp' },
}));

app.use(observability); // correlation IDs + structured logs + flow metrics
app.use('/api/x/attachments', express.raw({ limit: '10mb', type: () => true })); // v2.1: raw file bytes
// Imaging uploads are streamed straight to disk by the route (POST /api/images/:mrn
// and /library), so they must NOT pass through express.raw — that buffered the
// whole body in memory. The JSON share endpoint still uses express.json below.
// DICOMweb STOW-RS posts raw DICOM (or multipart/related) up to 50 MB.
app.use('/api/interop/dicom', express.raw({
  limit: '50mb',
  type: () => true,
}));
app.use(express.json({ limit: '8mb' })); // lab file uploads (base64) can be large
app.use(cookieParser());

// ── Security middleware (defense-in-depth) ──
app.use(methodGuard);           // Reject non-standard HTTP methods
app.use(sqlInjectionGuard);     // SQL injection pattern scanning
app.use(pathTraversalGuard);    // Prevent directory traversal
app.use(requestTimeout(30000, (req) => req.method === 'POST' && req.path.startsWith('/api/images'))); // 30s timeout; image uploads stream to disk and can take longer

// ── Native mobile app origins (Capacitor WebView) ────────────────
// The Android/iOS APKs load their UI from the app bundle itself, so their
// fetch() calls carry an Origin of https://localhost (Android WebView) or
// capacitor://localhost (iOS) — which is NOT this server's host and would
// otherwise trip the CSRF guard below. These apps authenticate with Bearer
// tokens instead of cookies. Override with CAPACITOR_ORIGINS (empty to disable).
const CAPACITOR_ORIGINS = new Set(
  (process.env.CAPACITOR_ORIGINS ?? 'https://localhost,capacitor://localhost')
    .split(',').map(s => s.trim()).filter(Boolean)
);

// ── CSRF guard: state-changing API calls must come from our own origin ──
// (Hosting proxies may rewrite the session cookie to SameSite=None, which
// would otherwise let cross-site pages fire authenticated writes.)
// NOTE: Electron desktop app and same-host browser UIs are allowed through.
app.use('/api', (req, res, next) => {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') return next();
  const origin = req.headers.origin;
  if (!origin) return next(); // non-browser clients (curl, tests, Electron) send no Origin
  // Allow file:// protocol (Electron desktop app)
  if (origin.startsWith('file://')) return next();
  // Allow native mobile app origins (Capacitor APKs — Bearer-token auth)
  if (CAPACITOR_ORIGINS.has(origin)) return next();
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  try {
    if (new URL(origin).host !== host) {
      return res.status(403).json({ error: 'Cross-origin request rejected' });
    }
  } catch { return res.status(403).json({ error: 'Invalid Origin header' }); }
  next();
});

// ── Security Headers: Additional hardening beyond Helmet ──
app.use((req, res, next) => {
  // Prevent MIME type sniffing
  res.setHeader('X-Content-Type-Options', 'nosniff');
  // Control referrer information leakage
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  // Feature policy - disable unnecessary browser features
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=(), payment=()');
  // HSTS with includeSubDomains and preload (for production)
  if (config.isProd) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
  }
  next();
});

// ── CORS (production API access) ─────────────────────────────────
if (config.isProd) {
  app.use('/api', (req, res, next) => {
    const allowedOrigins = [
      ...(process.env.CORS_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean),
      ...CAPACITOR_ORIGINS,
    ];
    const origin = req.headers.origin;
    if (origin && allowedOrigins.length > 0 && allowedOrigins.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Veltruvia-Native');
      // Let native WebViews read the sliding-renewal header (mobile-api.js
      // swaps it into localStorage so APK sessions never hard-expire).
      res.setHeader('Access-Control-Expose-Headers', 'X-Veltruvia-Refreshed-Token');
    }
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    next();
  });
}

// ── Rate limiting ─────────────────────────────────────────────────
const testMode = String(process.env.VELTRUVIA_TEST_MODE || '') === '1';
// v2.6.1: in test mode auth limiting is disabled so the API suite (which
// fires dozens of logins in seconds) can run; production keeps the strict
// limiter because VELTRUVIA_TEST_MODE is never set by the real server.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: testMode ? 100000 : 30,   // 30 auth attempts per 15 min per IP
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many attempts, please try again later' },
});
const apiLimiter = rateLimit({ windowMs: 60 * 1000, max: 300 });
const storeLimiter = rateLimit({ windowMs: 60 * 1000, max: 60 }); // Stricter for shared stores

// ── Health check (for cloud hosts) ────────────────────────────────
// Shallow by default (fast, for load-balancer pings); ?deep=1 also checks
// the database so a broken DB surfaces as unhealthy instead of silently 200.
app.get('/health', async (req, res) => {
  const health = { ok: true, ts: new Date().toISOString(), version: APP_VERSION, commit: APP_COMMIT };
  
  if (req.query.deep === '1') {
    // Check database
    try {
      await db.prepare('SELECT 1 AS ok').get();
      health.db = true;
      // Which storage engine actually opened — the same value the '[db] using'
      // log line reports, in a form CI can assert on.
      health.dbImpl = activeImpl();
    } catch (e) {
      health.db = false;
      health.ok = false;
    }

    // Live aggregate counters for the public download page mockup.
    // Counts only — no patient identifiers or clinical data leave the box.
    try {
      const docs = await db.prepare("SELECT COUNT(*) AS n FROM users WHERE role IN ('doctor','admin')").get();
      health.doctors = docs ? Number(docs.n) : 0;
    } catch (e) { /* non-fatal */ }
    try {
      const entries = await db.prepare('SELECT COUNT(*) AS n FROM audit_log').get();
      health.auditEntries = entries ? Number(entries.n) : 0;
    } catch (e) { /* non-fatal */ }
    try {
      // v2.5: the patient store is now encrypted (patient-store.enc.json) via
      // lib/json-stores.js — read() transparently migrates legacy plaintext.
      const { createEncryptedStore } = await import('./lib/json-stores.js');
      const store = createEncryptedStore('patient-store.json', { label: 'health-count' }).read();
      if (store && typeof store === 'object') {
        health.patients = Object.keys(store).filter(k => !/^lab_/.test(k)).length;
      }
    } catch (e) { /* non-fatal */ }
    try {
      health.uptimeHours = Math.floor(process.uptime() / 3600);
    } catch (e) { /* non-fatal */ }
    
    // Local audit chain status (file-based, no outbound RPC).
    try {
      const { default: blockchain } = await import('./blockchain/index.js');
      const stats = await blockchain.getStats();
      if (stats.chainValid) {
        // A chain that no longer covers every audit_log row has been reset
        // (or truncated) since it was last continuous. Surface that as 'gap'
        // instead of 'valid' so a silent reset can't pass a health check.
        const auditRows = Number.isFinite(health.auditEntries) ? health.auditEntries : stats.entryCount;
        health.auditChain = (stats.entryCount < auditRows) ? 'gap' : 'valid';
      } else {
        health.auditChain = 'invalid';
      }
      health.auditEntryCount = stats.entryCount;
    } catch (e) {
      health.auditChain = 'error';
    }

    // External audit sink (AUDIT_WEBHOOK_URL): visible so a forwarder that has
    // been failing for a week is noticed by the health check, not an audit.
    try {
      const { sinkStats } = await import('./audit-sink.js');
      health.auditSink = sinkStats();
    } catch (e) { /* non-fatal */ }
    
    if (!health.ok) {
      return res.status(503).json(health);
    }
  }
  
  res.json(health);
});

// Alias /api/health for Electron client apps
app.get('/api/health', async (req, res) => {
  try {
    await db.prepare('SELECT 1 AS ok').get();
    res.json({ ok: true, ts: new Date().toISOString() });
  } catch (e) {
    res.status(503).json({ ok: false, error: e.message });
  }
});

// ── Metrics (admin-only): per-flow count / error rate / latency ───
app.get('/api/metrics', apiLimiter, authenticate, async (req, res) => {
  if (req.auth.role !== 'admin') {
    const first = await db.prepare('SELECT id FROM users ORDER BY created_at ASC LIMIT 1').get();
    if (!first || first.id !== req.auth.subjectId) return res.status(403).json({ error: 'Admin access required' });
  }
  res.json(metricsSnapshot());
});

// ── API routes ────────────────────────────────────────────────────
app.use('/api/auth', authLimiter, authRouter);
app.use('/api/sync', apiLimiter, syncRouter);
// Shared store endpoints get stricter rate limiting
const syncStoreLimiter = rateLimit({ windowMs: 60 * 1000, max: 60, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many store requests' } });
app.use('/api/team', apiLimiter, teamRouter);
app.use('/api/admin', apiLimiter, adminRouter);
app.use('/api/settings/features', apiLimiter, featureFlagsRouter);
app.use('/api/admin', apiLimiter, adminDashboardRouter);
app.use('/api/docs', openapiRouter);
app.use('/api/push', apiLimiter, pushRouter);
app.use('/api/email', emailRouter); // has its own per-route limiters
app.use('/api/schedule', apiLimiter, scheduleRouter);
app.use('/api/cds', apiLimiter, clinicalRouter);
app.use('/api/rx', apiLimiter, prescriptionRouter);
app.use('/api/features', apiLimiter, clinicalFeaturesRouter);
app.use('/api/clinical', apiLimiter, clinicalScoringRouter);
app.use('/api/tb', apiLimiter, tumorBoardRouter);
app.use('/api/care', apiLimiter, careOpsRouter);
app.use('/api/interop', apiLimiter, interopRouter);
app.use('/api/ops', apiLimiter, adminOpsRouter);
app.use('/api/telehealth', apiLimiter, telehealthRouter);
app.use('/api/auth/otp', authLimiter, emailOtpRouter);
app.use('/api/hl7', apiLimiter, hl7Router);
app.use('/api/eprescribe', apiLimiter, eprescribingRouter);
app.use('/api/fhir', apiLimiter, fhirRouter);
app.use('/api/hipaa', apiLimiter, consentRouter);
app.use('/api/breach', apiLimiter, breachRouter);
app.use('/api/blockchain', blockchainRouter); // chain metadata + hashes only, own limiter
app.use('/api/x', apiLimiter, enhanceRouter);
app.use('/api/images', apiLimiter, imagesRouter);

// Billing router has its own auth middleware — mount under /api
app.use('/api', apiLimiter, billingNccnHipaaRouter);

// ── 404 for unknown API routes ──────────────────────────────────
app.all('/api/*', (req, res) => {
  res.status(404).json({ error: 'Endpoint not found', path: req.originalUrl });
});

// ── Download proxy (same-origin, CSP-safe) ────────────────────────
// Proxies GitHub release assets through this server so downloads work
// without cross-origin navigation (which iframes/browsers may block).
// Filename is strictly validated to prevent path traversal / SSRF.
app.get('/dl/:name', async (req, res) => {
  const name = req.params.name;
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(name)) {
    return res.status(400).send('Invalid filename');
  }
  // Newest first, without hard-coding a tag: GitHub redirects
  // /releases/latest/download/<asset> to the current release, so a version
  // bump never leaves this proxy serving the previous build. The pinned tags
  // stay behind it so a download cannot go offline while a release is being
  // published (or if an asset is ever withdrawn).
  const tags = ['v2.7.7', 'v2.7.6', 'v2.7.5', 'v2.7.1'];
  const urls = [
    'https://github.com/sakshibiradar022002-wq/oncoconnect1/releases/latest/download/' + encodeURIComponent(name),
    ...tags.map((tag) => 'https://github.com/sakshibiradar022002-wq/oncoconnect1/releases/download/' + tag + '/' + encodeURIComponent(name)),
  ];
  let upstream = null;
  try {
    for (const url of urls) {
      const attempt = await fetch(url, { redirect: 'follow' });
      if (attempt.ok) { upstream = attempt; break; }
    }
    if (!upstream) {
      return res.status(404).send('Release asset not found: ' + name);
    }
    res.setHeader('Content-Disposition', 'attachment; filename="' + name + '"');
    res.setHeader('Content-Type', upstream.headers.get('content-type') || 'application/octet-stream');
    const cl = upstream.headers.get('content-length');
    if (cl) res.setHeader('Content-Length', cl);
    const { Readable } = await import('node:stream');
    Readable.fromWeb(upstream.body).pipe(res);
  } catch (e) {
    if (!res.headersSent) res.status(502).send('Proxy error: ' + (e && e.message ? e.message : e));
  }
});

// ── Serve the frontend (built HTML apps) ──────────────────────────
// The Doctor UI is only for the installed desktop app. A normal browser
// that opens / or /index.html goes to the download page instead.
function isDesktopElectron(req) {
  return /Electron/i.test(req.get('user-agent') || '');
}
app.get(['/', '/index.html'], (req, res, next) => {
  if (isDesktopElectron(req)) return next();
  return res.redirect(302, '/download.html');
});
app.use(express.static(join(__dirname, '..', 'public')));

// Extension-less alias so the documented /docs URL resolves to the page
// that is versioned with this build.
app.get('/docs', (req, res) => {
  res.sendFile(join(__dirname, '..', 'public', 'docs.html'));
});

// Unknown non-API GETs get a real 404 (the SPA fallback previously served
// index.html with HTTP 200 for ANY path, hiding broken links).
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api/')) return next();
  // Only the installed desktop app gets the Doctor shell; browsers get the
  // download page so the Doctor web UI does not run in a browser.
  const page = isDesktopElectron(req) ? 'index.html' : 'download.html';
  res.status(404).sendFile(join(__dirname, '..', 'public', page));
});

// ── Error handlers (order matters: Sentry before custom) ────────────
app.use(sentryErrorHandler()); // Sentry error handler
app.use(errorHandler);         // Custom error handler

export { app };
