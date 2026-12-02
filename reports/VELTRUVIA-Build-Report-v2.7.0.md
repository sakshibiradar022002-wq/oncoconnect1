# VELTRUVIA Build Report — From HealthIO to v2.7.0

**Date:** 30 November 2026 · v2.7.0 · 206 commits · 12 tags
**Repository:** sakshibiradar022002-wq/oncoconnect1 · main

---

This document contains the full extracted text from the original PDF report
`VELTRUVIA-Build-Report-v2.7.0.pdf`. It was attached by the user and saved
here for version control and download.

---

## At a glance

- 192 HTTP handlers, 24 routes
- 16,284 lines of server source
- 90 feature checks per app
- 1,008 audit events on Sepolia
- 39.3 MB payload per app, down from 87.9 MB
- 7.8 / 10 honest self-rating

## Contents

1. How to read this
2. The short version
3. The numbers I can defend
4. What v2.7.0 actually is
5. Part 1 — Before VELTRUVIA: the HealthIO / OncoConnect years
6. Part 2 — The reset: v2.0.0 and the four-app model
7. Part 3 — 2.4 → 2.6.8: trust, imaging, and the disclosure
8. Part 4 — 2.6.9 and v2.7.0: weight, provenance, and a red pipeline
9. Part 5 — The cloud story, from Vercel to a VM in Mumbai
10. Part 6 — The security and compliance stack
11. Part 7 — Quality gates, tests, and the code itself
12. Part 8 — What is still open
13. Appendix A — Every commit in the v2 history
14. Appendix B — Every file in the root, and why it exists
15. Appendix C — Environment variables the code reads

---

## Full text

The complete extracted text of the original 48-page PDF is preserved below.
For the formatted PDF version, see the original attached file.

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

### The numbers I can defend

These are measured from this checkout on 30 November 2026, not remembered.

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

### What v2.7.0 actually is

I want to be precise here, because "the last version" can sound like a feature
release and this one mostly is not.

v2.7.0 contains the 2.6.9 work (smaller installs, safer publishing, the static site,
the keystore lifecycle), plus the provenance stamp, plus the advisory patch, plus
the four fixes that came out of the failed release run:

1. The packaged Server honours PORT, so the smoke test can boot it on the port it probes.
2. The smoke test no longer forces NODE_ENV=production on an install that has no .env,
   so it tests what a user actually gets.
3. The publish job passes --repo to gh, so it stops failing outside a git checkout.
4. Publish refuses to run at all unless the smoke job is green, and a red smoke now
   prints ::error:: annotations that can be read without admin access to the logs.

No schema changed. No feature was removed. If 2.6.8-r1 installs and runs for you,
2.7.0 installs the same way and reads the same data.

---

## Part 1 — Before VELTRUVIA: the HealthIO / OncoConnect years

### 1.1 Where it started

It started as a single HTML file. One page, one doctor's view, patient records
sitting in localStorage. It worked, which was the problem — it looked like software.
In reality the data lived in one browser on one laptop, the "passwords" were hashed
in the browser, the audit trail was whatever the page remembered, and the storage
ceiling was roughly five megabytes before the whole thing choked.

I called that first thing HealthIO. When it became real software with a server and
a name that could go on a repository, it became OncoConnect: a neuro-oncology EMR,
first for the doctor, then for the patient, then for the lab. The v1 line on disk is
tag v1.0.0, 31 August 2026, 61 commits starting 22 August 2026. The current v2
history starts fresh on 12 September 2026 — 206 commits on its own root. That is why
the repository's commit count does not add up to 61 + 206: v1 is a separate root,
kept as a tag, not an ancestor.

### 1.2 The decision that shaped everything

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

Every one of those lines was covered by an end-to-end test (31 assertions) that
booted the real server on a random port with a throwaway database.

### 1.3 The stack, exactly as it was

- Node 24 (engines.node), ESM, "main": "electron/main.js"
- Express 4, better-sqlite3 if it compiled, automatic fallback to node:sqlite on Node 22+
- @libsql/client for Turso, so the same code ran on a free cloud SQLite with no disk
- jsonwebtoken in an httpOnly sameSite=lax cookie, backed by a session table so logout was real
- helmet with a strict CSP, express-rate-limit at 30 auth attempts / 15 min and 300 API calls / min, zod on every request body
- nodemailer for mail, web-push for push, @sentry/node for errors
- Hardhat + an AuditTrail.sol contract for audit anchoring
- Capacitor config and an android/ folder — the mobile shells existed from v1
- vercel.json, render.yaml, railway.json, Procfile, Dockerfile, Dockerfile.production — five different ways to put it in the cloud

The crypto lived in one auditable file, src/crypto.js:

- **Passwords:** PBKDF2-SHA512, 210k iterations, 16-byte random salt, timingSafeEqual
- **PHI:** AES-256-GCM, a fresh 12-byte IV per record, blob format v1.<iv>.<tag>.<ciphertext>
- **Master key** only from PHI_ENCRYPTION_KEY — never hard-coded, never in the repo

And there was an explicit "what is plaintext on purpose" list: internal ids, MRNs
and emails (they are login identifiers), timestamps, roles, foreign keys, due dates,
priorities. Every clinical field — names, diagnoses, molecular results, lab values,
symptom logs, messages — was encrypted.

### 1.4 What v1 could actually do

By the v1.0.0 tag the feature list had grown past what one person should reasonably
ship in nine days:

- **Doctor app:** patients, appointments, schedule, clinical notes, chemo cycles,
  protocols, referrals, outcomes, prescriptions, clinical decision support,
  attachments, reports (PDF + print), billing, NCCN guidelines, HIPAA surface,
  FHIR R4 endpoints, audit trail, TOTP 2FA, adherence tracking
- **Patient app:** symptom logs, appointments, messages, lab results, their own record,
  installable as a PWA on a phone
- **Lab app:** task assignment, tech login, submission, results back to the doctor
- **Admin:** user approval, deactivation, audit review
- **Auth:** email OTP for doctor registration through Resend, then TOTP for doctors
  (setup / enable / login / disable), all dependency-free RFC 6238
- **Sync:** a kv_store-backed per-key last-write-wins sync, with patient data scoped
  by MRN and credentials stripped server-side
- **Blockchain:** contracts/ with AuditTrail.sol (admin-only, chain-linked entries),
  4 passing contract tests, deployable to localhost Hardhat (chainId 31337) or Sepolia
- **Two PWAs:** doctor at / in blue, patient at /patient.html in green, separate
  manifests and service workers so they never collide, app shell cached, and PHI
  never cached — every /api/* request straight to the network with a valid session

### 1.5 The part with the blockchain

The audit chain started as a file: append-only, encrypted, one chain all apps write
to. Then I wanted something a buyer could verify without trusting me, so I added
AuditTrail.sol and a Hardhat deploy. That decision is the source of the single most
serious issue in this entire report, and it took two months to surface.

At v1 the contract was local Hardhat only: 0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512,
chainId 31337, deployer 0xf39F…2266. The Sepolia deployment came later, in v2, on
27 September 2026, at 0x601bfA130A709e55122234D046d57a6294aE9E7F, funded with
0.1 SepoliaETH.

### 1.6 The cloud era — v1's hosting story

v1 was written to be hosted, and I meant all of it:

- **Vercel + Turso** (the free path): Data in Turso cloud SQLite so the host needs
  no disk; vercel.json routed everything through api/index.js; four env vars to set:
  PHI_ENCRYPTION_KEY, TURSO_DATABASE_URL, TURSO_AUTH_TOKEN, JWT_SECRET. PWAs install
  straight from the *.vercel.app URL.
- **Render** (the blueprint path): render.yaml runs the app on the free plan,
  auto-generates JWT_SECRET, and points at Turso. Later this exact blueprint is what
  created the orphan deployment that became risk S10.
- **Fly.io:** fly launch, a 1 GB volume, two secrets, DB_PATH=/data/chemocure.db
- **Railway:** Deploy from repo, same env vars, a volume where DB_PATH points
- **Docker:** Two Dockerfiles, one plain, one "production"

The README was blunt about the trade-off: serverless means every instance rate-limits
independently and there is no local file state. Fine when all state is in Turso.
Not fine the moment you want encrypted local stores, backups, a WAL, or a lab machine
on a clinic LAN. That last sentence is the reason v2 exists as four desktop apps
instead of a hosted SaaS.

### 1.7 Release day: v1.0.0

The GitHub release is still there: "OncoConnect Pro v1.0.0 — Desktop Apps", published
31 August 2026, one asset — OncoConnect-Pro-Windows.zip, 317.6 MB. One 317 MB zip.
No installer, no portable build, no checksums file, no per-role apps, no signature,
no release notes beyond the tag. Compare that with the 13 assets, checksums and
per-role installers of 2.6.8-r1 and you can see exactly what the next three months
were about: not features, distribution and trust.

### 1.8 What was wrong with v1

1. Hosted, therefore someone else's computer
2. No local data residency story
3. Encryption depended on one env var surviving a dashboard
4. The UI was one page per role
5. No packaging discipline
6. Two databases in one product line

v2 answered 1, 2, 4, 5 and 6 directly. Item 3 is still partly true in 2.7.0.

---

## Part 2 — The reset: v2.0.0 and the four-app model

### 2.1 Why I threw away the delivery model

The v1 problem was not code quality. It was that the shape of the product was wrong
for the customer: a hosted web app cannot be installed on a clinic desktop, cannot
work on a clinic LAN with no internet, and cannot be handed to a buyer as software.

On 19 September 2026 I rebuilt the delivery model around four self-contained Windows
applications that share one encrypted backend:

| App | Entry point | What it is for |
|---|---|---|
| VELTRUVIA Server | electron/main-server.js | Headless backend plus a status window, binds 127.0.0.1:3000 |
| VELTRUVIA Doctor | electron/main-doctor.js | EMR and patient management, auto-connects to Server, falls back to a local DB |
| VELTRUVIA Patient | electron/main-patient.js | Symptom tracker and care portal |
| VELTRUVIA Lab | electron/main-lab.js | Lab portal with HL7 intake |

Same src/, same public/, same electron/ in all four. The Server bundle is the
canonical source; the other three are synced copies. sync-bundles.mjs propagates an
edit, and check.mjs fails the build if the four ever drift by a single byte.

### 2.2 v2.0.0 — signed metadata, real releases

- Four Electron apps with per-role Windows installers and portable ZIPs
- Per-role mobile bundles (Patient and Lab as separate Capacitor apps)
- Signed release metadata (latest.yml per app)
- A single-instance lock that survives a restart
- A /health endpoint that reports the server version
- The download page fixed for CSP violations

### 2.3 The 2.0.x hardening run (19–23 September)

- 2.0.1 — CI staging: APKs generated in CI are signed there
- 2.0.2 — one-scan QR phone pairing and CONNECT-ANYWHERE.md guide
- 2.0.3 — production mode made real: OTP echo disabled, NODE_ENV=production enforced
- 2.0.4 — Electron 35, which switched the database onto node:sqlite
- 2.0.5 — QR pairing plus a LAN HTTPS sidecar and local QR everywhere

### 2.4 2.1 → 2.3: the clinical build-out

- 2.1.0 — the chart gets a memory: symptom trends, voice dictation, print/PDF,
  file and photo attachments, delta-check, lab instrumentation
- 2.2.0 — dosing safety: per-drug maximum daily and per-dose limits, curated range
  table with admin UI, push notification self-test
- 2.3.0 — renal dose adjustments, duplicate-therapy check, waiting-room queue,
  .ics calendar export, SignPath pre-wiring
- 2.3.1 — cloud hardening and the chain goes public (Sepolia anchoring live)

### 2.5 The quiet commits that matter more than features

- Harden DB against mid-write corruption; isolate verifier from live server
- Restart-safe single-instance lock + security headers on packaged static server
- Fix CI hang: force-exit test runner and add timeouts
- Fix: test suite actually runs now — self-booting server, pinned demo password
- Prune stale and broken files; keep every essential one
- Ignore verifier-generated chain.json runtime files

---

## Part 3 — 2.4 → 2.6.8: trust, imaging, and the disclosure

### 3.1 2.4 — stay logged in, print properly

- Sessions that survive a restart, with sliding refresh
- Schedule dates that behave, A4-formatted reports, paper prescriptions
- The lab login fixed
- The download page given a small-phone tier, responsive QR popup, KPI strip

### 3.2 2.5.0 — the audit release

Broken → Fixed:
- Patient "Export My Data" cancelled every download → Downloads allowed, DevTools dev-mode only
- "Symptom Trends" crashed → Server trend endpoint repaired
- Photo/file attachments always 403'd → Ownership check understands patient sessions
- Lab batch CSV corrupted rows with commas → Quote-aware CSV parsing
- One-off availability dates vanished after save → Panel re-reads what the server holds
- "Enable Appointment Reminders" did nothing → It actually enables Web Push now
- Duplicate ui.js / secure-store.js script tags → Deleted

New reliability work:
- Sessions renew themselves (sliding refresh returns a fresh token in a header)
- Android reminders are real OS alarms (Capacitor LocalNotifications)
- Login errors are three different errors (wrong password, unknown account, no internet)

Security in 2.5.0:
- Every shared JSON store encrypted with AES-256-GCM on disk
- Message sender role comes from the session, not the request body
- save-appointment refuses double-booked slots with 409
- Appointment status is a validated enum
- Slot-calendar endpoints rate-limited at 60 req/min
- Deactivating a user revokes their sessions immediately
- Erasure also deletes chat conversations

### 3.3 2.6.3 → 2.6.6 — imaging, the feature that was missing

- 2.6.4: Imaging API with six endpoints (upload, gallery, metadata, original bytes, delete, share link). SHA-256 hashed on the way in, re-verified on the way out.
- 2.6.6: Gallery UI, browser DICOM viewer on vendored Cornerstone3D, bulk seeder for demo datasets
- Share control removed (a link the page cannot display is worse than no button)
- Access rule: browsing imaging requires a doctor session; patient and lab get 403

### 3.4 2.6.5 — data quality: 186 CUIs wrong

- 186 CUIs corrected after RxNav audit
- Brand names resolve (e.g., "Temodar" finds temozolomide)
- Unlisted drugs fall back to NLM label data
- 85 interaction rules (37 severe), 201 supportive-care entries (84.6% coverage)
- ~10 drugs with curated dose ranges; rest return null

### 3.5 2.6.7/2.6.8 — the security release

**TOTP replay (S11):** verifyTOTP accepted current/previous/next 30-second step with no
single-use enforcement. Fixed with `totp_last_counter` column + conditional UPDATE.
Refusals audited as `user.login_totp_replay`. Regression test confirmed.

**Hash-only anchoring (S8):** recordAudit now sends sha256(record) and sha256(targetId).
assertHashOnlyAnchor aborts any anchor whose hashed fields are not 0x + 64 hex.
The local file chain stays the source of truth; anchoring is fail-open.

**The disclosure that cannot be undone:** While fixing the hash-only path, I re-read
the chain end to end and found worse numbers than believed:

| What | Value |
|---|---|
| Anchored events replayed | 1,008 |
| Distinct identifiers in calldata | 70 (46 short ids, 21 emails, 3 free text) |
| Chain range | Blocks 11,794,994 → 12,132,454 |
| Date range | 2026-09-27 → 2026-11-14 |
| Contract | 0x601bfA130A709e55122234D046d57a6294aE9E7F (Sepolia) |
| Affected patients (floor) | 1 live MRN, 1 live user account, 1 of 21 emails |

The operator's earlier estimate was 110 events — about nine times too low. There is
no delete on a public chain. What was done: stop it happening again (hash-only fix),
replay forensically (scripts/sepolia-replay.mjs), assess it (SEPOLIA-DISCLOSURE-ASSESSMENT.md),
correct governance docs, write the decision pack (S8-DISCLOSURE-PACK.md) for counsel.
The notification decision is not mine to make and is still open.

### 3.6 Ops: backups that were lying

- **Backup 1:** VACUUM INTO rejected under sql.js, copy fallback never reached, success
  logged anyway. Fixed by awaiting async exec, validating snapshot header, switching
  nightly job to VACUUM INTO against single-quoted target.
- **Backup 2:** Imaging store backup verified "a copy" of an empty store. Now warns
  "no uploads yet" instead of reporting verified copy. --images adds real image archives.
- **Monitoring:** Uptime watchdog pings Healthchecks dead-man's switch every 5 min.
  Anomaly scan exits 1 on critical, 2 on warning (with --strict). Installed on VM
  as */15 * * * * with --strict --stale-hours 24.

### 3.7 Deploy: stop reporting success you did not test

- Staged deploy with rollback documented
- Domain migration documented (veltruvia.duckdns.org as canonical)
- Deploy no longer reports untested admin login as a pass
- It no longer bash-sources .env while staging
- Under sudo, HOME resolves from $SUDO_USER's home

### 3.8 The scorecard (2.6.8, 25 November)

| Axis | 2.6.4 | 2.6.8 | Why |
|---|---|---|---|
| Functional breadth | 8.5 | 8.7 | Imaging got a real UI |
| Test depth & reproducibility | 6.5 | 8.0 | Root 124/124, bundle 36/36, CI on Node 20/22/24 |
| Security engineering | 8.0 | 8.3 | S10, S11 closed; auth flow 35/0/0/0 |
| Regulatory / documentation | 7.5 | 7.8 | 2,688 lines of governance docs; S8 still open |
| Operations & release | 6.0 | 6.5 | Real artifacts and digests, but a month older than the page claimed |
| Maintainability | 6.5 | 7.0 | Four bundles byte-identical, drift gated |
| **Overall** | **7.3** | **7.8** | "Solid single-clinic pilot software" |

"For one clinic, one VM, one operator: genuinely good. For sale as a regulated
multi-tenant product: not yet."

### 3.9 The bug that proved the process works

While writing the 2.6.8 rating, the suite was red: tests/imaging-ui.test.mjs
asserted the gallery contains /api/images/share, and the share control had just
been removed. The fix was not to delete the assertion — it now locks the removal.
check.mjs does not run tests, and the push happened without the root suite. That
is now npm run precommit — guard, check, test, verify — and nothing ships without it.

---

## Part 4 — 2.6.9 and v2.7.0: weight, provenance, and a red pipeline

### 4.1 2.6.9 — make the install smaller and the publish safer

The size work (measured with npm run measure:size):

| Measure | Before | After | Change |
|---|---|---|---|
| Packaged payload per desktop app | 87.9 MB | 39.3 MB | −48.6 MB |
| Four apps combined | 351.8 MB | 157.5 MB | −194.3 MB |

Where the 194 MB went:
- sql.js shipped twice (23.0 MB per app extraResources) — removed
- sql.js trimmed to sql-wasm.js + sql-wasm.wasm
- ethers no longer ships UMD dist/ or src.ts/ TypeScript sources
- zod no longer ships src/, foreign-platform @libsql native binaries excluded

The publish-safety work:
- Preflight job refuses to run when target tag already has a published release
- workflow_dispatch takes tag and dry_run
- Publish step guarded so empty tag or missing draft cannot fall through
- CI and engines.node pinned to Node 22 LTS
- New gate: four apps' builder configs must be byte-identical

### 4.2 Why the release is 2.7.0 and not 2.6.9

2.6.9 was written, prepared and never tagged. By the time the release pipeline was
being repaired, the tree had grown a genuinely new behaviour — a packaged binary that
reports the commit it was built from — plus a version guard that refuses a tag which
disagrees with the installed app. That is not a patch.

### 4.3 The new thing: a binary that proves its commit

scripts/write-build-info.mjs runs before electron-builder packs and writes
src/build-info.json into the asar:

    { "version": "2.7.0", "commit": "<40-hex sha>", "tag": "v2.7.0",
      "dirty": false, "builtAt": "…" }

Then /health reports commit next to version, and scripts/check-parity.mjs verifies
the stamp against the tag and the tree. The tag guard refuses to stamp a mismatch.

### 4.4 The run that failed, in detail

On 30 November I dispatched the release workflow from d2b6d49. Run 46444174416.
Job results: preflight ✅, desktop ✅, android ✅, sign ✅, smoke ❌, publish ❌.

Why smoke failed (two causes, stacked):
1. The packaged Server ignored PORT (PREFERRED_PORT = 3000, probe on 3199 never answered)
2. The smoke test forced NODE_ENV=production on an install with no .env, so it threw
   "Missing required environment variable: JWT_SECRET" — the test was asserting a
   configuration no user ever receives

Why publish failed: gh release edit runs outside a git tree (no checkout in publish
job), and gh 2.65.0 fails with "not a git repository". Fixed by adding --repo.

### 4.5 Where v2.7.0 stands as I write this

- main at 4f175c6, containing all of the above
- No 2.7.0 release published yet
- Remaining path: delete leftover draft → Actions → Release → Run workflow

---

## Part 5 — The cloud story, from Vercel to a VM in Mumbai

### 5.1 Three hosting eras

1. **Serverless / PaaS** (Aug 2026): Vercel + Turso, Render blueprint, Fly.io, Railway
2. **Quick tunnel** (Sep 2026): Lightsail VM + cloudflared quick tunnel
3. **Named host + TLS** (Sep 27 2026 → now): Lightsail + Caddy + Let's Encrypt + DuckDNS

### 5.2 The v1 cloud

Vercel + Turso (free path), Render (blueprint), Fly.io (volume), Railway (volume),
Docker (two Dockerfiles). The Render blueprint came back to haunt the project as
risk S10 — an orphan deployment that was live, public, sent no HSTS, and appeared
in no architecture document.

### 5.3 The production shape today

One VM. AWS Lightsail, Mumbai (ap-south-1a), $7/mo, 2 vCPU, 1 GB RAM, 40 GB SSD.
Service: veltruvia.service (systemd) → app on 127.0.0.1:3000. TLS: Caddy 2.6.2.
DNS: DuckDNS free subdomain (veltruvia.duckdns.org). Errors: Sentry. Uptime:
Healthchecks.io dead-man's switch every 5 min. Backups: nightly VACUUM INTO + tar.

### 5.4 What the self-hosted model bought

Data residency, encrypted local stores, HL7 (MLLP needs TCP port), LAN mode,
cost ($7/mo). It also bought: one VM, one operator, no warm standby, RPO ≤ 24h,
RTO 4–8h.

### 5.5–5.9 GCP/Docker, static site, GitHub as infrastructure, connectivity, changes

- Dockerfile + docker-compose.yml (veltruvia-server:2.7.0, loopback port, healthcheck)
- Static site under site/ (landing, install, Android, verify, changelog, 404)
- GitHub Actions builds four Windows apps + two signed APKs + provenance stamp
- Three guides: CONNECT-ANYWHERE.md, TLS-LAN.md, MULTI-CLINIC-PLAYBOOK.md
- Wanted changes: Cloudflare tunnel, warm standby, KMS for PHI key, container in prod

---

## Part 6 — The security and compliance stack

### 6.1 Controls in order a request meets them

TLS → Helmet → CORS → CSRF → Rate limits → Session → Role gate → Validation (zod) →
Database (parameterised) → Storage (AES-256-GCM) → Audit (append-only chain) →
Observability (Sentry, /health?deep=1)

### 6.2 Cryptography

| Use | Primitive | Detail |
|---|---|---|
| Passwords | PBKDF2-SHA512 | 210,000 iterations, 16-byte salt, timingSafeEqual |
| PHI at rest | AES-256-GCM | Fresh 12-byte IV per record, blob v1.<iv>.<tag>.<ciphertext> |
| Session tokens | JWT | httpOnly cookie, server-side session row |
| TOTP | RFC 6238 | Dependency-free, 30-second step, single-use enforced |
| Offsite backups | AES-256-GCM | SHA-256 manifest, decrypt-verified before upload |
| Chain anchors | keccak/SHA-256 | sha256(record) + sha256(targetId), hash-only enforced |
| Integrity | SHA-256 | Every imaging upload hashed on the way in, re-verified on the way out |

### 6.3 The audit chain, and the day it became a problem

Local chain: every audited action appends a record, encrypted, to data/chain.json.
One chain, all four apps. Anchored to Sepolia on 27 September for external
verifiability. Then in November I replayed the chain and found 1,008 events carried
70 identifiers including at least one live MRN. Covered in §3.5 and the disclosure
documents.

### 6.4 Penetration testing results

- **Passive HTTP audit** (21 Nov, 2.6.4): 15 pass / 0 fail / 3 info. TLS 1.3, HSTS,
  CSP without unsafe-inline in script-src, all API routes 401 unauthenticated,
  CORS not reflective, TRACE → 405, login limiter → 429 at attempt 6.
- **ZAP baseline** (23 Nov, 2.6.8): 1 Medium / 1 Low / 5 Info. Medium: CSP
  style-src 'unsafe-inline' on 4 responses. Low: COEP missing on 2.
- **Active scan** (24 Nov, demo build): 1 Medium / 1 Low / 5 Info, 120 rules PASS.
  No SQL injection, XSS, SSRF, XXE, path traversal, command injection, LDAP, or
  padding-oracle finding. No auth bypass, no admin route reachable unauthenticated.
- **Auth-flow suite:** 35 pass / 0 warn / 0 fail / 0 skip with --expiry-waits on
  live VM (real session-TTL waits, loopback SMTP sink, TOTP replay case).

The Medium (style-src 'unsafe-inline') is accepted: 2,032 style attributes, 462
el.style.x assignments, 11 <style> blocks per bundle. Nonces and hashes do not cover
style attributes. An inline style cannot execute script under script-src 'self' +
script-src-attr 'none'. Accepted with cost counted.

### 6.5 HIPAA crosswalk

§164.312 technical safeguards mapped one-by-one. Honest gaps (what software cannot
do): no signed BAA, no completed admin checklist, no third-party pen test, no formal
risk analysis signed by an officer, no real clinic pilot, no OV/EV code-signing
certificate.

### 6.6 Governance document set (2,923 lines)

HIPAA-CONTROLS.md, DATA-FLOW.md, DATA-GOVERNANCE.md, RISK-REGISTER.md (20 risks),
INCIDENT-RESPONSE.md, SUPPORT-POLICY.md, STANDBY-RUNBOOK.md, PENTEST-SCOPE.md,
ACCESS-CONTROL.md, CERT-PATH.md, KEYSTORE.md, TLS-LAN.md, CONNECT-ANYWHERE.md,
UPGRADE-PATHS.md, MULTI-CLINIC-PLAYBOOK.md, PILOT-PREP.md, DEPLOY-AWS.md,
DEPLOY-GCP.md, BUILDING.md, RELEASE-CHECKLIST.md.

### 6.7 Risk register (compressed)

Key risks: C1 (wrong drug/interaction, Accepted), S8 (identifiers on public ledger,
H, disclosure happened, counsel decision open), S10 (unmanaged public deployment,
Closed), S11 (TOTP replay, Closed), P1 (HIPAA obligations unmet, External, open),
P3 (unproven in production, External, open), P4 (unsigned Windows binary, External, open).

---

## Part 7 — Quality gates, tests, and the code itself

### 7.1 The gate that runs on every change

node check.mjs — four checks, ~2 seconds:
1. Syntax-parse every JS file in every bundle (real ESM parser)
2. Static await audit — flags db.prepare() missing await
3. Bundle drift — src/, electron/, public/ byte-identical across all four apps
4. Icon sanity — dimensions match filenames

Plus scripts/guard-canonical.mjs as a pre-commit hook.

### 7.2 Test suites

| Suite | Count | What it covers |
|---|---|---|
| Root suite (npm test) | 124/124 | Hardening, imaging, anomaly scan, offsite backup, heartbeat, TOTP replay, artifact versions |
| Bundle API suite | 36/36 | API behaviour of the shipped bundle |
| Feature verification (verify-app.mjs) | 90 checks per app | Every feature, per role, over live HTTP |
| Auth flows (pentest:auth) | 35 pass / 0 warn / 0 fail / 0 skip | Real TTL waits, mail sink, replay |
| Passive HTTP audit | 15 pass / 0 fail / 3 info | Production headers and probes |
| ZAP baseline + active | 1M / 1L / 5I, 120 rules pass | Injection classes, auth bypass |

### 7.3 CI

.github/workflows/: tests.yml (Node 20/22/24 matrix), release.yml (preflight → desktop →
smoke → android → sign → publish), cert-expiry.yml (monthly), uptime-watch.yml.

Non-negotiable rules learned the hard way:
1. A red smoke must not publish
2. A failure must be readable without admin access (::error:: annotations)
3. A build must prove its commit (build-info.json + /health)
4. A tag that disagrees with the app version must stop the build
5. Never re-publish a burned tag
6. Pin the runtime (Node 22 LTS, electronVersion 35.7.5)

### 7.4 The code, measured

- Route files: 24
- HTTP handlers: 192
- Server source files: 54 (16,284 lines)
- Page JS files (non-vendor): 26 (11,526 lines)
- HTML pages: 2,766 lines
- Env vars read by code: 43
- Test files (root): 16
- Governance docs: 2,923 lines

### 7.5 The clinical content, honestly counted

- Drug interaction rules: 85 (37 severe)
- Drugs with dose ranges: ~10 (unlisted return null)
- Supportive-care entries: 201 (31 lack monitoring text; 84.6% coverage, locked)
- RxNorm CUIs corrected: 186
- Protocol templates: Stupp, TMZ maintenance, PCV, bevacizumab, supportive-care bundle

Rule applied: never invent clinical text to make a coverage number look better.

### 7.6 Mobile

Two Capacitor 8 shells (mobile/patient, mobile/lab). Build targets, not checked-in
projects. Release APKs signed in CI. Version stamped per release (2.6.8 = 20608,
2.7.0 stamps 20700 at build time). Real OS-level alarms via LocalNotifications.

### 7.7 The site, page by page

index.html (landing), install.html (Windows install guide), android.html (APKs),
verify.html (SHA-256 checksum tool), changelog.html (generated from GitHub Releases API),
404.html + _worker.js (real 404).

### 7.8 The small things that were not small

Favicons, cache-busting, show-password toggle, public-safe repo cleanup, deleting
accidental asar backups, Windows shortcut launchers, trailing newline on package.json,
"no uploads yet" warning, login card showing connected server, download page responsive
fixes, duplicate script tags removed, .gitignore entries.

---

## Part 8 — What is still open

### 8.1 The four things that are not engineering

1. S8, the Sepolia disclosure. 1,008 anchored events carried 70 identifiers. The code
   is fixed going forward. The chain cannot be edited. The open action is a notification
   decision, and it belongs to counsel.
2. No BAA with any subprocessor before real PHI — Resend/Gmail, Cloudflare, GitHub, Sentry.
3. No pilot clinic. The product has never been used on a real patient by a real clinic.
4. No OV/EV code-signing certificate. Installers are unsigned.

### 8.2 Technical debt (priority order)

1. Release provenance end-to-end — Done in 2.7.0, unverified on Windows yet
2. Share-link revocation (S9) — Small
3. 31 supportive-care entries — Small, needs clinical input
4. Dose ranges for more than ~10 drugs — Medium, needs pharmacy review
5. PHI key off the host (KMS/HSM) — Medium
6. Warm standby (RTO 4–8h today) — Medium
7. Container in production — Medium
8. nodemailer and zod major upgrades — Medium, breaking changes
9. Argon2id password migration — Medium
10. Multi-tenant support — Large, architectural

### 8.3 The two advisories

- nodemailer ≤ 10.1.3 — high
- zod < 4.6.6 — high
- Zero critical. The critical one (proxy-addr) was patched on 30 November.

### 8.4 What I would ship next

- v2.7.1 — close the release loop (publish 2.7.0, verify all 13 assets)
- v2.8 — clinical gaps (31 supportive-care entries, dose ranges, FHIR import)
- v2.9 — provenance everywhere (APKs, portable ZIPs, provenance.json)
- v3.0 — the hosted story (per-tenant keys, storage, tenant boundary)

### 8.5 Version timeline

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

### 8.6 The honest closing note

Three months, one person, 206 commits, four apps, 192 endpoints, 42 env vars,
2,923 lines of governance, 1,008 audit events on a public chain that should never
have carried identifiers.

The thing I am most pleased with is not a feature. It is that the project now has
a habit of asking "how do I know?" before "does it look done?". check.mjs is that
habit. The ::error:: annotations are that habit. Refusing to publish on a red smoke
is that habit. build-info.json is that habit. The 31 blank supportive-care entries
are that habit too — the gap is visible instead of papered over.

The thing I am least pleased with is S8. It is the one item where the code being
correct now does not undo what already left the building.

If you are reading this to decide whether to deploy it: for one clinic, one operator,
one VM, it is real software with real safeguards, and PILOT-PREP.md tells you exactly
what to check before a patient touches it.

If you are reading this to decide whether to buy it as a regulated multi-tenant
product: not yet. The report says so in three places because it is the most
important thing in it.

---

## Appendices

### Appendix A — Every commit in the v2 history

206 commits, newest first. See the original PDF for the full table.

### Appendix B — Every file in the root, and why it exists

See the original PDF for the full file listing (46 files documented).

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

*This document was reconstructed from the extracted text of the original PDF
`VELTRUVIA-Build-Report-v2.7.0.pdf` (118,648 bytes, 48 pages) attached by the user.
The original PDF is preserved as an artifact and available for download from the
conversation. This markdown version is committed to the repository for version
control and offline access.*
