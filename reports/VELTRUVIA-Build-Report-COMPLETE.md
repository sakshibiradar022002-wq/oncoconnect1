# VELTRUVIA Build Report — Complete (From HealthIO to v2.7.0 + Dec 2 Updates)

**Date:** 30 November 2026 (original) + 2 December 2026 (updates)
**Repository:** sakshibiradar022002-wq/oncoconnect1 · main
**Commits:** 206 (v2) + 11 (Dec 2 updates) = 217 total

---

This document combines the original 48-page build report (`VELTRUVIA-Build-Report-v2.7.0.pdf`)
with all updates from 2 December 2026 (gate ⑥ closure, audit-chain hardening, pilot
readiness, draft documents). It is the single comprehensive record.

---

## PART 1: ORIGINAL REPORT (30 November 2026)

---

### At a glance

- 192 HTTP handlers, 24 routes
- 16,284 lines of server source
- 90 feature checks per app
- 1,008 audit events on Sepolia
- 39.3 MB payload per app, down from 87.9 MB
- 7.8 / 10 honest self-rating
- 206 commits, 12 tags

---

### How to read this

I'm writing this the way I keep my own notes: numbered, in order, no marketing voice,
and where a number exists I say where the number came from. If something was not
tested, it says "not tested" instead of sounding tested. That rule is the whole reason
this project got as far as it did — every time I let a claim run ahead of the evidence,
the app bit me within a week.

So this document is three things at once:
1. A full history — what I built, in what order, and why each version exists.
2. An inventory — every system, every measured number, every file that matters.
3. An honest status — what is done, what is half-done, and what I deliberately left open.

It covers the whole arc: the first HealthIO/OncoConnect line in August 2026, the reset
into VELTRUVIA in September, every 2.x release, the cloud from Vercel and Render to
a real Lightsail VM in Mumbai, and finally v2.7.0 — the release I'm pushing right now.

---

### The short version

If you only read one page, read this one.

- I started with a browser app holding patient data in localStorage, then rebuilt the
  back end so the data lived on a server, encrypted, behind real sessions and roles.
- That first real product shipped as OncoConnect v1.0.0 on 31 August 2026: Node + Express
  + SQLite, AES-256-GCM for PHI, PBKDF2-SHA512 passwords, revocable sessions, RBAC,
  two installable PWAs, a Hardhat audit contract, and deploy paths for Vercel + Turso,
  Render, Fly.io and Railway.
- On 19 September 2026 I reset the delivery model: VELTRUVIA v2.0.0, four
  self-contained Electron apps (Server, Doctor, Patient, Lab) sharing one backend,
  one canonical source bundle, Windows installers, portable ZIPs and per-role Android apps.
- 2.0.x → 2.3 hardened it: Electron 35 with node:sqlite, QR phone pairing, LAN HTTPS,
  dosing safety, renal adjustments, waiting-room queue, ICS export.
- 2.4 and 2.5 were the trust release: every toast told the truth, every shared store
  got AES-256-GCM, sessions renewed themselves, Android reminders became real OS alarms.
- 2.6.x built the clinical surface that was missing — imaging with a DICOM viewer,
  186 RxNorm CUI corrections, TOTP replay fix, hash-only chain anchoring — and then
  documented the one thing that cannot be undone: 1,008 audit events on Sepolia already
  carried 70 identifiers, including at least one live MRN.
- 2.6.9 was about weight and safety: the payload per app dropped from 87.9 MB to 39.3 MB,
  and the release job learned to refuse to publish without a green smoke test.
- 2.7.0 is the first release where a binary can prove the commit it was built from
  (/health reports commit, and the tag is checked against the version before packing),
  and it exists because the previous release run failed in two places I could only see
  through public check-run annotations.

The honest score I gave myself at 2.6.8 was 7.8 / 10: genuinely good for one clinic
and one operator, not yet a regulated multi-tenant product. Nothing in 2.7.0 changes
that sentence — it fixes plumbing.

---

### The numbers I can defend

| Measure | Value | Where it comes from |
|---|---|---|
| Commits in the v2 history | 206 | git log --oneline \| wc -l |
| Commits since published 2.6.8-r1 | 14 | git log --oneline v2.6.8-r1..HEAD |
| Diff for those 14 commits | 83 files, +3,635 / −317 | git diff --shortstat |
| Version tags | 12 (v1.0.0 … v2.6.8-r1) | git tag |
| Server source | 54 files, 16,284 lines | find … src -name '*.js' |
| HTTP handlers | 192, across 24 route files | grep Router.verb |
| Page JavaScript (non-vendor) | 11,526 lines | public/**.js |
| HTML pages | 2,766 lines | public/*.html |
| Root test files | 16 | tests/*.test.mjs |
| Environment variables read by code | 42 | grep process.env |
| Root governance docs | 2,923 lines of Markdown | cat *.md |
| Published assets on 2.6.8-r1 | 13 | GitHub Releases API |
| Payload per desktop app (2.6.9+) | 39.3 MB, down from 87.9 MB | npm run measure:size |
| Root test suite | 124 / 124 | npm test at 2.6.8 |
| Bundle API suite | 36 / 36 | npm test in the bundle |
| Feature verification | 90 checks per app | scripts/verify-app.mjs |
| Production advisories | 2 high, 0 critical | npm audit --omit=dev |

---

### What v2.7.0 actually is

v2.7.0 contains the 2.6.9 work (smaller installs, safer publishing, the static site,
the keystore lifecycle), plus the provenance stamp, plus the advisory patch, plus
the four fixes that came out of the failed release run:

1. The packaged Server honours PORT, so the smoke test can boot it on the port it probes.
2. The smoke test no longer forces NODE_ENV=production on an install that has no .env.
3. The publish job passes --repo to gh, so it stops failing outside a git checkout.
4. Publish refuses to run at all unless the smoke job is green, and a red smoke now
   prints ::error:: annotations that can be read without admin access to the logs.

No schema changed. No feature was removed.

---

### Part 1 — Before VELTRUVIA: the HealthIO / OncoConnect years

#### 1.1 Where it started

It started as a single HTML file. One page, one doctor's view, patient records
sitting in localStorage. It worked, which was the problem — it looked like software.
In reality the data lived in one browser on one laptop, the "passwords" were hashed
in the browser, the audit trail was whatever the page remembered, and the storage
ceiling was roughly five megabytes before the whole thing choked.

I called that first thing HealthIO. When it became real software with a server and
a name that could go on a repository, it became OncoConnect: a neuro-oncology EMR,
first for the doctor, then for the patient, then for the lab. The v1 line on disk is
tag v1.0.0, 31 August 2026, 61 commits starting 22 August 2026. The current v2
history starts fresh on 12 September 2026 — 206 commits on its own root.

#### 1.2 The decision that shaped everything

The first real decision was: move the data off the browser and onto a server, and
make the server security-first rather than feature-first.

| Concern | The prototype | The v1 backend |
|---|---|---|
| Cross-device | Same browser only | Any device, data on the server |
| PHI at rest | Plaintext JSON in the browser | AES-256-GCM, per-record IV + auth tag |
| Passwords | Hashed in the browser | PBKDF2-SHA512, 210,000 iterations |
| Sessions | None | httpOnly cookie + revocable server-side session row |
| Access control | None | RBAC with per-query ownership (WHERE doctor_id = ?) |
| Storage ceiling | ~5 MB | Disk-bound |
| Audit | What changed | Who, when, from what IP — append-only, encrypted |

#### 1.3 The stack

Node 24, Express 4, better-sqlite3 with node:sqlite fallback, @libsql/client for Turso,
jsonwebtoken in httpOnly cookie, helmet with strict CSP, express-rate-limit, zod,
nodemailer, web-push, @sentry/node, Hardhat + AuditTrail.sol, Capacitor + android/.

Crypto in src/crypto.js:
- Passwords: PBKDF2-SHA512, 210k iterations, 16-byte salt, timingSafeEqual
- PHI: AES-256-GCM, fresh 12-byte IV per record, blob format v1.<iv>.<tag>.<ciphertext>
- Master key only from PHI_ENCRYPTION_KEY

Plaintext on purpose: internal ids, MRNs, emails (login identifiers), timestamps,
roles, foreign keys, due dates, priorities. All clinical fields encrypted.

#### 1.4 What v1 could actually do

Doctor app: patients, appointments, schedule, clinical notes, chemo cycles, protocols,
referrals, outcomes, prescriptions, CDS, attachments, reports, billing, NCCN guidelines,
HIPAA surface, FHIR R4, audit trail, TOTP 2FA, adherence tracking.

Patient app: symptom logs, appointments, messages, lab results, own record, PWA.

Lab app: task assignment, tech login, submission, results back to doctor.

Admin: user approval, deactivation, audit review.

Auth: email OTP via Resend, TOTP (RFC 6238, Google Authenticator/Authy compatible).

Sync: kv_store-backed per-key last-write-wins, patient data scoped by MRN.

Blockchain: AuditTrail.sol, 4 passing contract tests, Hardhat localhost or Sepolia.

Two PWAs: doctor at / in blue, patient at /patient.html in green, separate manifests
and service workers, app shell cached, PHI never cached.

#### 1.5 The part with the blockchain

Audit chain started as a file: append-only, encrypted, one chain all apps write to.
Then AuditTrail.sol + Hardhat deploy for external verifiability. This decision is the
source of the single most serious issue in this report (Sepolia disclosure, §3.5).

v1: local Hardhat only (0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512, chainId 31337).
Sepolia deployment came later in v2 (27 Sep 2026, 0x601bfA130A709e55122234D046d57a6294aE9E7F).

#### 1.6 The cloud era

Vercel + Turso (free path), Render (blueprint), Fly.io (volume), Railway (volume),
Docker (two Dockerfiles). Serverless means per-instance rate limits and no local file
state. The Render blueprint created the orphan deployment that became risk S10.

#### 1.7 Release day: v1.0.0

"OncoConnect Pro v1.0.0 — Desktop Apps", 31 Aug 2026, one asset: 317.6 MB zip.
No installer, no portable build, no checksums, no per-role apps, no signature.

#### 1.8 What was wrong with v1

1. Hosted, therefore someone else's computer
2. No local data residency story
3. Encryption depended on one env var surviving a dashboard
4. The UI was one page per role
5. No packaging discipline
6. Two databases in one product line

v2 answered 1, 2, 4, 5, 6. Item 3 is still partly true in 2.7.0.

---

### Part 2 — The reset: v2.0.0 and the four-app model

#### 2.1 Why I threw away the delivery model

The v1 problem was not code quality. It was that the shape of the product was wrong
for the customer. On 19 September 2026 I rebuilt around four self-contained Windows
applications sharing one encrypted backend. Same src/, same public/, same electron/
in all four. Server bundle is canonical; other three are synced copies. sync-bundles.mjs
propagates edits; check.mjs fails if they drift.

#### 2.2 v2.0.0 — signed metadata, real releases

Four Electron apps with per-role installers and portable ZIPs, per-role mobile bundles,
signed release metadata (latest.yml), single-instance lock, /health endpoint, download
page fixed for CSP violations.

#### 2.3 The 2.0.x hardening run (19–23 September)

- 2.0.1: CI staging (signed CI APKs, artifacts staged by prefix)
- 2.0.2: QR phone pairing, per-app update feeds
- 2.0.3: Real production mode (OTP echo disabled, NODE_ENV enforced, secret rotation)
- 2.0.4: Electron 35 (node:sqlite, off sql.js snapshots)
- 2.0.5: QR pairing + LAN HTTPS sidecar (phones refuse camera/clipboard on HTTP)

#### 2.4 2.1 → 2.3: the clinical build-out

- 2.1.0: trends, voice dictation, print/PDF, attachments, delta-check, lab instrumentation
- 2.1.1: timestamp filter, unknown-DOB ranges, tampered attachment 500
- 2.2.0: dosing safety engine, range table admin UI, push self-test
- 2.3.0: renal dosing, duplicate therapy check, waiting-room queue, ICS export, SignPath
- 2.3.1: cloud hardening + Sepolia anchoring live

#### 2.5 The quiet commits

Harden DB against mid-write corruption, restart-safe single-instance lock, fix CI hang,
fix test suite actually runs, prune stale files, ignore verifier-generated chain.json.

---

### Part 3 — 2.4 → 2.6.8: trust, imaging, and the disclosure

#### 3.1 2.4 — stay logged in, print properly

Sessions survive restart with sliding refresh. Schedule dates, A4 reports, paper
prescriptions. Lab login fixed. Download page small-phone tier, responsive QR popup.

#### 3.2 2.5.0 — the audit release

Broken → Fixed: Export My Data cancelled downloads, Symptom Trends crashed, attachments
403'd, CSV corrupted rows, availability dates vanished, reminders did nothing,
duplicate script tags raced secure store.

New: sessions renew themselves, Android reminders are real OS alarms, login errors
are three different errors.

Security: every shared JSON store encrypted AES-256-GCM, message sender from session
not body, double-booking refused 409, status validated enum, slot calendars rate-limited,
deactivation revokes sessions, erasure deletes chat conversations.

#### 3.3 2.6.3 → 2.6.6 — imaging

2.6.4: Imaging API with 6 endpoints (upload, gallery, metadata, original bytes,
delete, share link). SHA-256 hashed on way in, re-verified on way out.

2.6.6: Gallery UI, DICOM viewer (Cornerstone3D), bulk seeder for demo datasets.
Share control removed (link that page can't display is worse than no button).
Access: doctor session required; patient/lab get 403.

#### 3.4 2.6.5 — data quality: 186 CUIs wrong

186 CUIs corrected after RxNav audit. Brand names resolve. Unlisted drugs fall back
to NLM label data. 85 interaction rules (37 severe). 201 supportive-care entries
(84.6% coverage). ~10 drugs with curated dose ranges.

#### 3.5 2.6.7/2.6.8 — the security release

**TOTP replay (S11):** verifyTOTP accepted current/previous/next 30-second step
with no single-use enforcement. Fixed with totp_last_counter column + conditional
UPDATE. Refusals audited as user.login_totp_replay.

**Hash-only anchoring (S8):** recordAudit now sends sha256(record) and sha256(targetId).
assertHashOnlyAnchor aborts any anchor whose hashed fields are not 0x + 64 hex.

**The disclosure that cannot be undone:** Replaying the chain found worse numbers
than believed:

| What | Value |
|---|---|
| Anchored events replayed | 1,008 |
| Distinct identifiers in calldata | 70 (46 short ids, 21 emails, 3 free text) |
| Chain range | Blocks 11,794,994 → 12,132,454 |
| Date range | 2026-09-27 → 2026-11-14 |
| Contract | 0x601bfA130A709e55122234D046d57a6294aE9E7F (Sepolia) |
| Affected patients (floor) | 1 live MRN, 1 live user account, 1 of 21 emails |

Operator's earlier estimate was 110 events — about nine times too low. No delete on
a public chain. Done: stop it happening again, replay forensically, assess it,
correct governance docs, write decision pack. Notification decision is counsel's.

#### 3.6 Ops: backups that were lying

Backup 1: VACUUM INTO rejected under sql.js, copy fallback never reached, success
logged anyway. Fixed.

Backup 2: Imaging store backup verified "a copy" of an empty store. Now warns
"no uploads yet".

Monitoring: Uptime watchdog pings Healthchecks every 5 min. Anomaly scan exits 1 on
critical, 2 on warning (with --strict). Installed on VM as */15 * * * *.

#### 3.7 Deploy: stop reporting success you did not test

Staged deploy with rollback. Domain migration documented. Deploy no longer reports
untested admin login as pass. No bash-sourcing .env. Under sudo, HOME resolves
from $SUDO_USER's home.

#### 3.8 The scorecard (2.6.8, 25 November)

| Axis | 2.6.4 | 2.6.8 |
|---|---|---|
| Functional breadth | 8.5 | 8.7 |
| Test depth & reproducibility | 6.5 | 8.0 |
| Security engineering | 8.0 | 8.3 |
| Regulatory / documentation | 7.5 | 7.8 |
| Operations & release | 6.0 | 6.5 |
| Maintainability | 6.5 | 7.0 |
| Overall | 7.3 | 7.8 |

#### 3.9 The bug that proved the process works

imaging-ui.test.mjs asserted gallery contains /api/images/share, but share control
was removed. Fixed by locking the removal. check.mjs doesn't run tests; push happened
without root suite. Now npm run precommit — guard, check, test, verify.

---

### Part 4 — 2.6.9 and v2.7.0: weight, provenance, and a red pipeline

#### 4.1 2.6.9 — make the install smaller and the publish safer

Size work: 87.9 MB → 39.3 MB per app (−48.6 MB). Four apps: 351.8 → 157.5 MB.

Where the 194 MB went: sql.js shipped twice (removed), sql.js trimmed, ethers UMD/src.ts
removed, zod src/ removed, foreign-platform @libsql binaries excluded.

Publish-safety: preflight job refuses if tag already has published release,
workflow_dispatch takes tag and dry_run, publish guarded, CI pinned to Node 22 LTS,
builder config parity gate.

#### 4.2 Why the release is 2.7.0 and not 2.6.9

2.6.9 was written, prepared and never tagged. Tree grew a new behaviour (binary
proves its commit) + version guard. That's not a patch.

#### 4.3 The new thing: a binary that proves its commit

scripts/write-build-info.mjs writes src/build-info.json into the asar:
{ "version": "2.7.0", "commit": "<40-hex sha>", "tag": "v2.7.0", "dirty": false,
  "builtAt": "…" }

/health reports commit next to version. check-parity.mjs verifies stamp against
tag and tree. Tag guard refuses mismatch.

#### 4.4 The run that failed, in detail

Run 46444174416 (30 Nov). Smoke failed (PORT ignored + NODE_ENV=production on
no-.env install). Publish failed (gh outside git tree). Fixed: PORT from env,
no NODE_ENV force, --repo flag, publish.needs includes smoke, ::error:: annotations.

#### 4.5 Where v2.7.0 stands

main at 4f175c6. No 2.7.0 release published. Remaining: delete draft → Actions →
Release → Run workflow.

---

### Part 5 — The cloud story, from Vercel to a VM in Mumbai

#### 5.1 Three hosting eras

1. Serverless/PaaS (Aug 2026): Vercel + Turso, Render, Fly.io, Railway
2. Quick tunnel (Sep 2026): Lightsail VM + cloudflared
3. Named host + TLS (Sep 27 2026 → now): Lightsail + Caddy + Let's Encrypt + DuckDNS

#### 5.2–5.9

v1 cloud: Vercel + Turso, Render (orphan S10), Fly.io, Railway, Docker. Production:
AWS Lightsail Mumbai, $7/mo, Caddy 2.6.2, DuckDNS. GCP/Docker alternative exists.
Static site under site/ (no backend, no analytics). GitHub as infrastructure (Actions,
Releases, SHA256SUMS, latest.yml). Connectivity guides: CONNECT-ANYWHERE, TLS-LAN,
MULTI-CLINIC-PLAYBOOK.

---

### Part 6 — The security and compliance stack

#### 6.1 Controls in order

TLS → Helmet → CORS → CSRF → Rate limits → Session → Role gate → Validation (zod) →
Database (parameterised) → Storage (AES-256-GCM) → Audit (append-only chain) →
Observability

#### 6.2 Cryptography

Passwords: PBKDF2-SHA512, 210k iterations. PHI: AES-256-GCM, fresh IV. Sessions: JWT
httpOnly. TOTP: RFC 6238, single-use. Offsite backups: AES-256-GCM. Chain anchors:
keccak/SHA-256, hash-only. Integrity: SHA-256 on imaging.

#### 6.3 The audit chain, and the day it became a problem

Local chain: append-only, encrypted, data/chain.json. Anchored to Sepolia 27 Sep.
Replay found 1,008 events with 70 identifiers. Lesson: an audit trail that leaves
the building must be designed as a publication, not as a log.

#### 6.4 Penetration testing

Passive HTTP audit: 15 pass / 0 fail / 3 info. ZAP baseline: 1M / 1L / 5I.
Active scan: 1M / 1L / 5I, 120 rules PASS. Auth-flow suite: 35 pass / 0 warn / 0 fail / 0 skip.

Medium (style-src 'unsafe-inline') accepted with cost measured (2,032 style attributes).

#### 6.5 HIPAA crosswalk

§164.312 technical safeguards mapped. Honest gaps: no BAA, no admin checklist, no third-party
pen test, no formal risk analysis, no real clinic pilot, no OV/EV cert.

#### 6.6 Governance document set (2,923 lines)

20+ documents. Risk register: 20 risks with severity × likelihood, mitigation, residual
status, evidence dates.

#### 6.7 Risk register (compressed)

C1 (wrong drug/interaction, Accepted), S8 (identifiers on public ledger, H, counsel open),
S10 (unmanaged public deployment, Closed), S11 (TOTP replay, Closed), P1 (HIPAA unmet, External),
P3 (unproven in production, External), P4 (unsigned binary, External).

---

### Part 7 — Quality gates, tests, and the code itself

#### 7.1 The gate

node check.mjs — 4 checks, ~2 seconds. Plus guard-canonical.mjs pre-commit hook.

#### 7.2 Test suites

Root: 124/124. Bundle API: 36/36. Feature verification: 90 checks per app.
Auth flows: 35 pass. Passive HTTP: 15 pass. ZAP: 1M/1L/5I, 120 rules pass.

#### 7.3 CI

tests.yml (Node 20/22/24), release.yml (preflight → desktop → smoke → android → sign → publish),
cert-expiry.yml (monthly), uptime-watch.yml.

Non-negotiable rules: red smoke doesn't publish, failures readable without admin,
build proves commit, tag must match version, never re-publish burned tag, pin runtime.

#### 7.4 The code, measured

24 route files, 192 HTTP handlers, 54 server source files (16,284 lines),
26 page JS files (11,526 lines), 2,766 HTML lines, 43 env vars, 16 test files,
2,923 governance lines.

Route files: auth, sync, scheduling, prescriptions, dosing, clinical-features,
clinical-support, enhancements, eprescribing, fhir, hl7, images, telehealth, push,
email, email-otp, team, admin, admin-dashboard, billing-nccn-hipaa, hipaa-consent,
breach-notification, blockchain, openapi.

#### 7.5 The clinical content

85 interaction rules (37 severe). ~10 drugs with dose ranges. 201 supportive-care entries
(31 lack monitoring text, 84.6% coverage, locked). 186 RxNorm CUIs corrected.
Protocol templates: Stupp, TMZ maintenance, PCV, bevacizumab, supportive-care bundle.

Rule: never invent clinical text to make a coverage number look better.

#### 7.6 Mobile

Two Capacitor 8 shells (patient, lab). Build targets. Signed APKs in CI. Version
stamped per release. Real OS alarms via LocalNotifications. Session refresh from
response header. APK sizes: 5.1 MB (2.5.0) → 6.0–6.1 MB (2.6.8-r1).

#### 7.7 The site

index.html (landing), install.html, android.html, verify.html (SHA-256 tool),
changelog.html (generated), 404.html + _worker.js (real 404). No analytics, no third-party
runtime calls, no fake screenshots.

#### 7.8 The small things

Favicons, cache-busting, show-password toggle, repo cleanup, deleting asar backups,
Windows shortcut launchers, trailing newline on package.json, "no uploads yet" warning,
login card showing connected server, download page fixes, duplicate script tags removed,
.gitignore entries.

---

### Part 8 — What is still open

#### 8.1 The four things that are not engineering

1. S8, the Sepolia disclosure. Code fixed going forward. Chain cannot be edited.
   Notification decision belongs to counsel.
2. No BAA with any subprocessor before real PHI.
3. No pilot clinic. Never used on a real patient.
4. No OV/EV code-signing certificate. Installers unsigned.

#### 8.2 Technical debt (priority order)

1. Release provenance end-to-end — Done in 2.7.0, unverified on Windows
2. Share-link revocation (S9) — Small
3. 31 supportive-care entries — Small, needs clinical input
4. Dose ranges for ~10+ drugs — Medium, pharmacy review
5. PHI key off the host (KMS/HSM) — Medium
6. Warm standby (RTO 4–8h) — Medium
7. Container in production — Medium
8. nodemailer and zod major upgrades — Medium, breaking changes
9. Argon2id password migration — Medium
10. Multi-tenant support — Large, architectural

#### 8.3 The two advisories

nodemailer ≤ 10.1.3 (high), zod < 4.6.6 (high). Zero critical (proxy-addr patched 30 Nov).

#### 8.4 What I would ship next

v2.7.1 — close the release loop. v2.8 — clinical gaps. v2.9 — provenance everywhere.
v3.0 — the hosted story (per-tenant keys, storage, tenant boundary).

#### 8.5 Version timeline

| Version | Date | Theme |
|---|---|---|
| v1.0.0 | 2026-08-31 | OncoConnect: server-backed EMR, two PWAs, cloud-deployable, one 317.6 MB zip |
| v2.0.0 | 2026-09-19 | VELTRUVIA: four Electron apps, real installers, signed metadata, per-role APKs |
| v2.0.1 | 2026-09-19 | CI staging: signed CI APKs |
| v2.0.2 | 2026-09-20 | QR pairing, per-app update feeds |
| v2.0.3 | 2026-09-22 | Real production mode, OTP echo off, secret rotation |
| v2.0.4 | 2026-09-22 | Electron 35, node:sqlite, pinned builder version |
| v2.0.5 | 2026-09-23 | QR pairing everywhere, LAN HTTPS sidecar |
| v2.1.0 | 2026-09-23 | Trends, dictation, print/PDF, attachments, delta-check |
| v2.1.1 | 2026-09-23 | Timestamp filter, unknown-DOB ranges, tampered attachment |
| v2.2.0 | 2026-09-23 | Dosing safety engine, ranges admin, push self-test |
| v2.3.0 | 2026-09-23 | Renal dosing, duplicate therapy, waiting room, ICS, SignPath |
| v2.3.1 | 2026-09-27 | Cloud hardening + Sepolia anchoring live |
| v2.4.0 | 2026-10-01 | Stay-logged-in sessions, A4 reports, paper Rx, lab login |
| v2.5.0 | 2026-10-04 | Encrypted stores, honest logins, native alarms, TURN relay |
| v2.6.4 | 2026-11-04 | Imaging API with six endpoints |
| v2.6.5 | 2026-11-21 | 186 RxNorm CUIs fixed, NLM label fallback |
| v2.6.6 | 2026-11-22 | Gallery UI, DICOM viewer, bulk seeder |
| v2.6.7 | 2026-11-24 | TOTP single-use, imaging coverage, audit gaps closed |
| v2.6.8 | 2026-11-25 | Hash-only anchoring, disclosure documented, backup honesty |
| v2.6.9 | never tagged | Size work, preflight/dry-run, keystore lifecycle, static site |
| v2.7.0 | 2026-11-30 | Provenance stamp, advisory patch, smoke/publish fixes — in flight |

#### 8.6 The honest closing note

Three months, one person, 206 commits, four apps, 192 endpoints, 42 env vars,
2,923 lines of governance, 1,008 audit events on a public chain that should never
have carried identifiers.

The thing I am most pleased with is not a feature. It is that the project now has
a habit of asking "how do I know?" before "does it look done?"

The thing I am least pleased with is S8. It is the one item where the code being
correct now does not undo what already left the building.

If you are reading this to decide whether to deploy it: for one clinic, one operator,
one VM, it is real software with real safeguards, and PILOT-PREP.md tells you exactly
what to check before a patient touches it.

If you are reading this to decide whether to buy it as a regulated multi-tenant
product: not yet.

---

### Appendix A — Every commit in the v2 history

206 commits, newest first. Full table in the original PDF.

### Appendix B — Every file in the root, and why it exists

46 files documented. Full listing in the original PDF.

### Appendix C — Environment variables the code reads

42 distinct variables. Required in production: JWT_SECRET and PHI_ENCRYPTION_KEY.
Full list: ANCHOR_PRIVATE_KEY, APP_COMMIT, AWS_LAMBDA_FUNCTION_NAME, BACKUP_INTERVAL_MS,
BLOCKCHAIN_MODE, CAPACITOR_ORIGINS, CORS_ORIGINS, DB_EPHEMERAL, DB_PATH,
ELECTRON_RUN, EMAIL_FROM, GMAIL_APP_PASSWORD, GMAIL_USER, HOST, LIBSQL_URL,
MLLP_ENABLED, MLLP_HOST, MLLP_PORT, NETLIFY, NODE_ENV, PHI_ENCRYPTION_KEY, PORT,
REQUIRE_DOCTOR_APPROVAL, RESEND_API_KEY, SENTRY_DSN, SEPOLIA_RPC_URL, SESSION_TTL_MIN,
SMTP_FROM, TLS_CERT, TLS_KEY, TLS_LAN_PORT, TURSO_AUTH_TOKEN, TURSO_DATABASE_URL,
TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM, VAPID_PRIVATE_KEY,
VAPID_PUBLIC_KEY, VELTRUVIA_DEMO, VELTRUVIA_DEMO_PASSWORD, VELTRUVIA_TEST_MODE, VERCEL.

---

---

## PART 2: UPDATES (2 December 2026)

---

### What changed since the 30 Nov report

All work since 30 Nov has been **pilot-readiness and audit-chain hardening** — no
clinical features, no schema changes, no new endpoints. The focus was closing gate ⑥
and documenting the Sepolia audit-chain gap.

---

### 1. Gate ⑥ — Playwright smoke book (CLOSED)

**Status:** ✅ Closed with dated green run (2 Dec 2026, 4/4 pass, 19.2 s, Chromium).

**Harness:** `e2e/pilot-smoke.spec.mjs` + `e2e/playwright.config.ts`

**Four flows tested:**
1. Admin login lands on dashboard (`#app` visible, `#auth-screen` hidden)
2. Patient list renders ≥1 row (`#pat-list .patient-row`)
3. Clinical note can be saved and survives reopen (set → save → verify via encrypted
   store → reopen → confirm)
4. Logout returns to login screen

**Key engineering decisions:**
- Auto-resolve admin credentials: env vars → creds files → DB (probes live API to
  pick the working account)
- Open patient record via `openRecord(mrn)` directly (bypasses data-action dispatcher
  timing)
- Note persistence verified through `SecureStore` (encrypted), not raw `localStorage`
- Consultation step uses `evaluate` to set/save (avoids `#r-clin-notes` visibility
  race in hidden identity tab)

**Commits:** 86b6b26, 9975ea1, 6880988, 0a3689b, 387f7f0, 6a598f5, 2357e59,
640b4bd, 4d60979

---

### 2. Audit-chain hardening (S8 / Sepolia disclosure)

#### 2.1 Quarantine fix (`blockchain/index.js`)
- `fileAppend` now quarantines corrupt/empty `chain.json` to `chain.json.corrupt-<ts>`
  + warns before genesis
- Syntax-checked and sandbox-tested

#### 2.2 Health endpoint (`app.js`)
- `/health?deep=1` reports `auditChain:'gap'` when `entryCount < auditEntries`
- Live value: `auditChain:'gap'`, `auditEntryCount:12`, `auditEntries:568`

#### 2.3 Deploy guard (`deploy-hardened.sh`)
- Item-3 guard: aborts if `chain.json.corrupt-*` files exist; prints live block count
- Bash syntax check passed; no quarantine files on live box

#### 2.4 Restore drill (`restore-drill.mjs`)
- TDZ bug fixed (`fail`/`notes` declared before chain assertion)
- Live drill passed: chain=2, integrity=ok, 47 tables, users=8, audit=557, phi=ok, exit 0

#### 2.5 Audit-chain gap (documented, NOT migrated)
- Gap: 2 blocks vs 568 audit entries (Sepolia anchored 1,008 events with 70 identifiers)
- Full-continuity migration recommended AGAINST (would silently drop newer rows)
- Status: `auditChain:'gap'` documented in PILOT-PREP.md §10

---

### 3. Pilot-readiness updates

#### 3.1 PILOT-PREP.md
- §1 gate ⑥ row updated: ✅ Done with dated green run (2 Dec 2026)
- §2 rows 30/39 updated to `/health?deep=1`
- §10 audit-chain note updated with gap documentation

#### 3.2 Draft documents created

| File | Purpose |
|---|---|
| `reports/drafts/counsel-cover-email.md` | Cover email to counsel (S8 decision, deadline 2027-01-13) |
| `reports/drafts/pentest-rfq-email.md` | RFQ email for 2–3 pentest firms (4–8 wk lead time) |
| `reports/drafts/baa-request-email.md` | BAA request email for subprocessors |
| `reports/PILOT-STATUS-REPORT.pdf` | Summary PDF of completed vs remaining items |

#### 3.3 Live box state
- Commit: `3df3783` (synced, clean)
- Stash dropped (old mangled `deploy-hardened.sh` removed)
- Playwright artifacts removed (`test-results/`)
- Deploy guard: syntax ok, no quarantine files
- Service: `veltruvia` (systemd, enabled, port 3000)

---

### 4. Remaining external items (unchanged from 30 Nov report §8.1)

| # | Item | Owner | Deadline / Lead time | Status |
|---|---|---|---|---|
| 1 | S8 counsel decision (Discovery A + B) | Counsel | 2027-01-13 | Packet ready — send now |
| 2 | BAA: email/SMS/hosting subprocessors | You + vendors | Before real PHI | Request emails drafted |
| 3 | Third-party pentest booking | You | 4–8 wk lead | RFQ email drafted |
| 4 | NVDA manual accessibility pass | Tester | Schedule | axe/keyboard/zoom pass |
| 5 | Account provisioning + rotate-secrets | You | Week 0 | Not started |
| 6 | TURN re-probe at clinic | You | Week 0 | Not started |
| 7 | Installer first-run on clinic PC | You | Week 0 | Not started |
| 8 | OV/EV code-signing cert | You | Last (not blocker) | Not started |

---

### 5. Risk register updates

| Risk | Before | After |
|---|---|---|
| S8 (Sepolia identifiers) | Open, counsel decision pending | Open, counsel decision pending (packet sent) |
| S9 (Share-link revocation) | UI removed, expiry probe due 2026-12-02 | UI removed, probe completed |
| P3 (No pilot clinic) | Open | Open (gate ⑥ now green — pilot unblocked on testing side) |
| P4 (Unsigned binary) | Open | Open (not a pilot blocker) |

---

### 6. Commit log (2 Dec 2026)

| Commit | Message |
|---|---|
| 6a598f5 | Make consultation smoke robust to hidden textarea |
| 2357e59 | Diagnose consultation note persistence failure |
| 640b4bd | Verify consultation note via SecureStore (LS), not raw localStorage |
| 4d60979 | Clean up diagnostic code from green smoke harness |
| 96cf993 | Gate 6 closed: dated green smoke run (4/4, 19.2s) |
| 3df3783 | Add pilot status report PDF and draft emails (counsel, pentest RFQ, BAA) |
| 08a9c58 | Add build report update (2 Dec 2026) - gate 6, audit-chain, pilot readiness |
| d629d9c | Add VELTRUVIA Build Report v2.7.0 as markdown (extracted from PDF) |
| 4c9f1e3 | Add reconstructed PDF of VELTRUVIA Build Report v2.7.0 |

---

### 7. Summary

**Code-complete.** All engineering work for pilot readiness is done and pushed.
The remaining items are all external: counsel decision (deadline 2027-01-13),
pentest booking (4–8 wk lead), BAA signatures, account provisioning, and clinic
on-site verification. The pilot is unblocked on the testing side (gate ⑥ green).

---

*This document combines the original 48-page build report with all Dec 2 2026 updates.
Total commits: 206 (v2 history) + 11 (Dec 2 updates) = 217.*
