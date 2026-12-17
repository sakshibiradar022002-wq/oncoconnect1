# Part 8 — What is still open

I would rather end with the gaps than the wins, because the gaps are what the next release is for.

## 8.1 The four things that are not engineering

1. **S8, the Sepolia disclosure.** 1,008 anchored events carried 70 identifiers, including at least one live MRN. The code is fixed going forward. The chain cannot be edited. The open action is a notification decision, and it belongs to counsel. Nothing I write in a release note closes this.
2. **No BAA with any subprocessor** before real PHI — Resend/Gmail, Cloudflare, GitHub, Sentry. AWS's BAA covers the region, which is why production sits there; the rest are dated items in `DATA-GOVERNANCE.md`.
3. **No pilot clinic.** The product has never been used on a real patient by a real clinic. That is risk P3 and it is rated H/H. Demo data proves the software runs; it does not prove the workflow.
4. **No OV/EV code-signing certificate.** Installers are unsigned. Windows SmartScreen says "Unknown publisher" on first launch. The published workaround is SHA-256 verification on `verify.html` and `SHA256SUMS.txt`. That is honest, and it is not a substitute for a certificate.

### 8.1.1 The compliance chain, in deadline order

None of this is code, and most of it is somebody else's decision. It is here because a report that ends at "the code is done" would be misleading about what actually stands between this build and a real patient.

1. **S8 breach decision — the only item with a clock.** The earliest defensible discovery date is 2026-11-14, which puts the HIPAA 60-day deadline at **2027-01-13**. `reports/S8-COUNSEL-BRIEF.md` goes to counsel (the draft cover email is in its appendix); two answers come back: which discovery date holds (Decision A), and whether a low-probability-of-compromise determination survives under both regimes (Decision B). Rule text: [HHS Breach Notification Rule](https://www.hhs.gov/hipaa/for-professionals/breach-notification/index.html), [45 CFR 164.410](https://www.ecfr.gov/current/title-45/subtitle-A/subchapter-C/part-164/subpart-D/section-164.410). India's DPDP Act 2023 is the stricter regime — intimation "without delay", no 60-day cushion: [MeitY](https://www.meity.gov.in/), text at [India Code](https://www.indiacode.nic.in/).
2. **A BAA with every subprocessor** — email, SMS, hosting. No clinic goes live without them. Required clauses: [HHS business associates guidance](https://www.hhs.gov/hipaa/for-professionals/privacy/guidance/business-associates/index.html).
3. **Pentest.** Nothing blocks it; it can run today. `PENTEST-SCOPE.md` is the runbook — ZAP passive baseline, authenticated baseline (session cookie in a file), API scan driven by the shipped OpenAPI spec. The S10 external-URL trap is already fixed. Tool: [OWASP ZAP](https://www.zaproxy.org/).
4. **Certificate.** Last, because it depends on 1–3.

## 8.2 The technical debt, in priority order

| # | Item | Why it matters | Effort |
|---|---|---|---|
| 1 | Release provenance end-to-end | The page, the binaries and the source tree must agree; 2.7.1 finally makes the binary state its commit, and smoke reads it back | **Done**: v2.7.1 published, smoke logged `version 2.7.1 commit 7516746…`, site regenerated from that release |
| 2 | Share-link revocation (S9) | A bearer link with no verified revocation path; expiry probe due 2026-12-02 | **Done**: v7.0.3 — `DELETE /api/images/share/:token` revokes immediately, re-sharing and image deletion both kill the link, expiry returns 410. Tokens now resolve through an index keyed by `sha256(token)`, one row read instead of decrypting every image on each unauthenticated request |
| 3 | 31 supportive-care entries | Clinical completeness; cannot be faked | Small, needs clinical input |
| 4 | Dose ranges for more than ~10 drugs | The largest clinical gap | Medium, needs pharmacy review |
| 5 | PHI key off the host (KMS/HSM) | Accepted risk S2 | Medium |
| 6 | Warm standby | RTO 4–8 h today. Automatic Lightsail snapshots were enabled on 2026-12-17 (daily 17:00 UTC, 7 kept), the first step | Medium: warm standby still not built |
| 7 | Container in production | Deployed ≠ in repo today | Medium |
| 8 | `nodemailer` and `zod` major upgrades | 2 high prod advisories, 0 critical (measured 30 Nov) | **Done**: v2.7.2 — `nodemailer` 10.6.2, `zod` 4.6.7, `npm audit --omit=dev` clean, 237/237 |
| 9 | Argon2id password migration | Better than PBKDF2 today | **Done**: 7.0.3 — argon2id (pure JS) with PBKDF2 fallback and rehash-on-login |
| 10 | Multi-tenant support | Currently single-clinic by design | Large, architectural |

## 8.3 The two advisories, named

Measured on 30 November in the shipped bundle with `npm audit --omit=dev`:

- **`nodemailer` ≤ 10.1.3 — high.**
- **`zod` < 4.6.6 — high.**

Zero critical. The critical one that was there earlier (`proxy-addr`) was patched on 30 November in commit `8d902d1`, along with two neighbours. The remaining two are major-version upgrades, which is why they are a planned piece of work and not a hasty patch: `zod@4` changes validation error shapes across 24 route files, and `nodemailer@10` changes transport options. Both need the full suite green before they land.

## 8.4 What I would ship next, in order

This list was written forward-looking, and four of its items have since shipped: **2.7.2**,
**2.7.5** (Doctor carries the backend), **2.7.6** (the update feeds) and **2.7.7** (the
release that carries them). **2.7.8 to 2.7.13** then fixed the delivery and data-safety
gaps a pilot clinic would hit first, including the live VM update, recovery and store
restore paths. The list is kept in the order it was written, because the order is the
argument, and each item says what actually happened.

**v2.7.1 — done, and it was not just the release loop.** It shipped the four fixes a hostile read of this report demanded: browser sessions capped (30 min idle / 12 h absolute, revoked on idle), `/health/anchor` plus a drift cron script, strict-by-default anomaly scanning, and `checked: false` with a dated, static-labelled CDS. It also closed the loop it was planned for: 13 assets published, site regenerated from the release, 10 checksums on the verify page, hero and changelog no longer advertising an older tag.

**v2.7.2 — the two advisories, on their own branch.** `zod@4` and `nodemailer@10` are both major upgrades against two high-severity advisories measured on 1 December. They touch validation error shapes across 24 route files and the mail transport, so they get a branch, the full suite (139 tests then, 237 now), the 360-check sweep and a smoke run before they go anywhere near `main`.

**v7.0.3 — the hardening pass.** Six phases off the rebuild plan: single-use password-reset tokens stored encrypted, silent migration failures made fatal, versioned schema migrations via `PRAGMA user_version`, thin desktop clients with no bundled `src/`, argon2id (pure JS, PBKDF2 fallback plus rehash on login), a PHI key ring with `reencrypt-phi.mjs`, local-only audit chain, an allowlist on every logged field, a restore drill that proves the backups restore, and — the last open security item — revocable share links.

**v2.8 — the clinical gaps.** Complete the 31 supportive-care entries with reviewed text, extend dose ranges with pharmacy sign-off, and add FHIR AllergyIntolerance/FHIR MedicationStatement import so allergy and medication completeness is not purely manual.

**v2.9 — provenance everywhere.** Extend the build stamp to the APKs and the portable ZIPs, add a `provenance.json` per asset, and make `verify.html` able to check a commit hash as well as a digest.

**v3.0 — the hosted story, properly.** If the product goes multi-clinic, the architecture changes: per-tenant keys, per-tenant storage, a real tenant boundary in every query, and a migration story. That is not a config flag and I would not pretend otherwise.

## 8.5 The version timeline, one line each

| Version | Date | One-line theme |
|---|---|---|
| v1.0.0 | 2026-08-31 | OncoConnect: server-backed EMR, two PWAs, cloud-deployable, one 317.6 MB zip |
| v2.0.0 | 2026-09-19 | VELTRUVIA: four Electron apps, real installers, signed metadata, per-role APKs |
| v2.0.1 | 2026-09-19 | CI staging: signed CI APKs, artifacts staged by prefix |
| v2.0.2 | 2026-09-20 | QR pairing, per-app update feeds, connect-anywhere guide |
| v2.0.3 | 2026-09-22 | Real production mode, OTP echo off, secret rotation |
| v2.0.4 | 2026-09-22 | Electron 35, `node:sqlite`, pinned builder version |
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
| v2.7.0 | 2026-11-30 | Provenance stamp, advisory patch, smoke/publish fixes — published |
| **v2.7.1** | 2026-12-01 | Session caps, anchor health, strict-by-default scan, honest CDS — published |
| **v7.0.3** | 2026-12-02 | Hardening pass: reset-token encryption, versioned migrations, argon2id with rehash-on-login, log allowlist, restore drill, revocable share links (S9) — published under a wrong label, corrected by 2.7.5 |
| **v2.7.2** | 2026-12-03 | Both high advisories cleared, care gaps closed, version-label guard, re-rated 8.5 — published |
| **v2.7.5** | 2026-12-04 | Doctor ships the backend; same-origin download proxy with fallback — published |
| **v2.7.6** | 2026-12-10 | All four update feeds uploaded and matched to real filenames; Android job and workflow repaired — published |
| **v2.7.7** | 2026-12-10 | The release that carries it: 15 assets, site changelog and checksums regenerated, APK links moved forward — published |
| **v2.7.8** | 2026-12-14 | Desktop e-mail verification and storage note fixed — published |
| **v2.7.9** | 2026-12-14 | Invoice delete, imaging merge, invoice/print and video updates — published |
| **v2.7.10** | 2026-12-15 | Adaptive launcher icons tracked for Android — published |
| **v2.7.11** | 2026-12-15 | Hard-coded server removed from docs and code, Doctor web UI blocked — published |
| **v2.7.12** | 2026-12-15 | Live server URL baked into apps, Node 24 release actions — published (run #34) |
| **v2.7.13** | 2026-12-16 | Data-safety, login, sync and recovery fixes — live on the VM; GitHub release pending |

## 8.6 The complete weakness ledger

Every weakness this report admits, gathered in one place so that a reader who
wants the bad news does not have to assemble it from nine chapters. The IDs are
the ones used in `RISK-REGISTER.md`; a row without an ID is an item from Part 8
or Appendix D. "State" is what the code and the evidence say today, not what a
release note says.

How each row closes, in steps a person can follow — vendor, cost, and the evidence that counts as done — is in **`OWNER-ACTIONS.md`**, one section per item.

Three rows carry the words **fixed in the working tree**: the missing
Cross-Origin-Embedder-Policy, argon2id as the patient/lab default, and the three
missing audit-chain endpoints. §8.6.1 records three more fixes in the tablet
reminder path. They are real code changes with a green suite behind them, and
they are not released and not in any installer or APK. Every other row is open,
and it says who or what has to move for it to close.

### Clinical safety

| Item | State | What closes it |
|---|---|---|
| Dose ranges (C2) | Ranges exist for about 10 drugs. Every other drug returns `null` with no alert, so the dosing engine is silent for most oncology agents | Pharmacy review and a signed range table — not a code change |
| Supportive-care text (C4) | 31 of 201 entries (84.6%) have monitoring and contraindication text; the suite locks the floor at 80% | Clinical input for the 31, then raise the floor |
| Interaction data (C1) | 85 hand-curated rules, 37 severe. Every response carries `live: false`, so "no known interactions" is never current | A licensed feed, with the licence and the cost that implies |
| Dosing arithmetic | The review still requires mg/m² with BSA, and some fields are free text where structured data would be safer | Structured fields plus a BSA calculator that refuses to guess |
| Software used as clinical judgment (C5) | The CDS is labelled advisory; nothing prevents over-reliance on it | A use policy the clinic signs, and training — not code |

### Security residuals

| Item | State | What closes it |
|---|---|---|
| Share links (S9) | Bearer tokens: anyone with the URL gets in. Revocation shipped in 7.0.3. The owed expiry re-probe now passes: `tests/share-expiry.test.mjs` moves a stored expiry into the past and the same URL answers **410** | Run the same probe once against the deployed host and record the date |
| No WAF (S5) | Credential stuffing is slowed only by rate limits and TOTP | A WAF in front of the VM, or an equivalent managed rule set |
| PHI key on the host (S2) | The key sits in `.env` on the same machine as the database, so one host compromise yields ciphertext and key | KMS/HSM custody of the key ring |
| Inline styles (S4) | CSP still allows `style-src 'unsafe-inline'`. Pass 1 of the rewrite is in the working tree (unreleased): 483 static attributes in 7 HTML pages became 268 classes in `css/inline-styles.css`. 1,621 static + 89 dynamic attributes remain in JS template strings, plus 11 style blocks. Pages not viewed in a browser | Finish passes 2–4, then tighten the policy (§4.17) |
| Cross-Origin-Embedder-Policy | **Fixed in the working tree.** `require-corp` now ships on every response. Every asset is same-origin and the two cross-origin calls are CORS fetches, so the policy should not block anything — but the six pages were not viewed in a browser after the change | A browser pass over the six pages |
| Password hashing | **Fixed in the working tree.** argon2id is now the default for patient and lab accounts too, not only doctor accounts. Legacy PBKDF2 hashes upgrade on the next successful login, and the LEG001 migration test now asserts a strong hash instead of one specific format | Nothing — but the change is unreleased |

### Reliability and operations

| Item | State | What closes it |
|---|---|---|
| One VM, no standby (O3) | Single host, RPO ≤ 24 h, RTO 4–8 h — the largest availability gap in the report. **First step done:** Lightsail automatic snapshots are on (confirmed 2026-12-17, daily at 17:00 UTC, 7 kept; ~1 h to launch from a snapshot) | A warm standby |
| Deployed ≠ in the repo | Production runs systemd and a checkout, not the Docker container in the repo; the two are separately verifiable claims | Run the container in production, or delete it from the repo |
| Two renewal moving parts (O4) | Certificate renewal and DuckDNS are separate pieces where one would do | One managed DNS + certificate pair |
| A failed deploy can brick the service (O5) | Restore-from-backup is the only rollback | A blue/green or image-tag rollback |
| Data loss (O1) | Mitigated, not eliminated, by the freshness guard, the pre-update snapshot and offsite key custody | A restore drill on a timer, not on memory |
| Audit chain gap | **Closed on the live VM on 2026-12-17.** The reconcile archived the old chain to `/home/ubuntu/veltruvia/app/chain.json.gap-2026-12-17T09-50-01` and rebuilt 762 blocks (761 entries, `recovered: true`) from `audit_log`. `/health?deep=1` now reports `auditChain: valid`, `auditEntryCount: 761`, `auditEntries: 761` | Keep it covered: run `scripts/audit-chain.mjs` on a daily cron and alert on a gap (see §4.17) |

The reconcile ran from `/home/ubuntu/veltruvia-repo` with the live paths:
`node scripts/audit-chain.mjs --db /home/ubuntu/veltruvia/app/chemocure.db --chain /home/ubuntu/veltruvia/app/chain.json --reconcile`.
The database is `chemocure.db` in the app folder; `chain.json` sits next to it,
because the server writes the chain in the DB folder. The old chain is kept, never
deleted. Rebuilt blocks are derived from `audit_log` and marked `recovered: true`.

### Distribution and trust

| Item | State | What closes it |
|---|---|---|
| Unsigned Windows binaries (P4) | SmartScreen says "Unknown publisher"; SHA-256 verification on `verify.html` is a workaround | An OV/EV code-signing certificate |
| Nothing installed, ever | No installer has been run, no APK installed, no auto-update observed. The update code path is reviewed, not proven | A clean machine and a real tablet, once each, with the result written down |
| Deployed build drifts from the repo | 2.7.13 is deployed on the live VM. The GitHub release for 2.7.13 was not confirmed at the time of writing | Publish the 2.7.13 release, then re-run the smoke test |
| Version-label fragility | A 7.0.2–7.0.4 typing mistake and a 63-character "SHA-256" both slipped through before guards caught them | The guards are now in the suite; the lesson is that labels need tests too |

### Business and compliance blockers

| Item | State | What closes it |
|---|---|---|
| Never used by a real clinic (P3, high) | Every workflow claim is untested against real practice | A pilot, with a named clinic and a signed scope |
| No BAAs | Resend/Gmail, Cloudflare, GitHub and Sentry all touch PHI-adjacent data unsigned; only AWS's BAA covers the region | A signed BAA per subprocessor |
| No officer-signed risk analysis | No administrative checklist and no human pentest; only automated ZAP runs | A signed analysis and a scoped pentest |
| S8 has a clock | Earliest defensible discovery date puts the HIPAA 60-day deadline at **2027-01-13**; counsel has not answered | Decisions A and B from counsel, then a notification decision |
| Subprocessor transparency (P2) | EU/GDPR is explicitly out of scope | A DPIA and a subprocessor list before any EU clinic |

### Architecture and maintainability

| Item | State | What closes it |
|---|---|---|
| Single-clinic by design | "Just add another tenant" is not a config flag; multi-tenancy is a large architectural lift | v3.0, if the product goes that way |
| Four byte-identical bundles | Every change propagates across 15 copies of the configs. The drift gate protects correctness at the cost of edit friction | A build step that generates the mirrors instead of copying them |
| Container not used, apps not containerised | The Dockerfile is in the repo and not the runtime; the four Electron apps are not containerised at all | Pick one story and make it true |

### Feature completeness gaps

| Item | State | What closes it |
|---|---|---|
| API-only surfaces | The breach-incident register, HIPAA role and retention admin, DICOM STOW, 837P export and FHIR AllergyIntolerance write exist as mounted endpoints, not visible screens | A screen per surface, or stop advertising them |
| Audit chain had no endpoint | **Fixed in the working tree.** `/api/blockchain/{status,blocks,verify}` now serve chain metadata and SHA-256 hashes. A block's `data` never leaves the server, because it holds the audit action, actor and target. Checked against a running server: status 200, blocks 200, verify `true` for a real hash, 400 for a bad one, and 404 before the fix | Deploy it, then open the two pages |
| Inventory checked from source | Counts and routes were re-checked from source and a running server, not by clicking through the apps, so some advertised flows are unverified end to end | A click-through pass, recorded |
| 56 environment variables in `src` (58 including Electron) | A wide configuration surface that is easy to misconfigure | Fewer variables with defaults, and a config check on boot |

### 8.6.1 Appointment reminders on a tablet

This is the one weakness in the ledger that the user of the product feels directly,
so it gets its own note.

The tablet app is the Android Patient app. An APK has no Web Push subscription,
so the server's hourly reminder scan — the path that sends the 7-day, 24-hour and
1-hour email and SMS reminders — cannot push into it. The server still sends those
emails and SMS messages, and they reach a closed tablet. The appointment alarm on
the device is a separate, local thing: the app asks Android for permission, then
schedules a local notification for each upcoming appointment.

What was wrong, and what the code now does — written in the working tree for the
next build, not released and not in any APK yet:

1. **An appointment booked less than a day ahead got no alarm at all.** The code
   returned early when the day-before slot was already past. It now falls back to
   two hours before, then ten minutes before, and only gives up inside that last
   ten minutes. Same-day bookings therefore get a reminder where they used to get
   silence.
2. **The alarm list was only rebuilt when the app started or reminders were
   switched on.** It is now also rebuilt when the app returns to the foreground
   and after a patient submits an appointment request, so a booking made while the
   tablet is in hand is armed without a restart.
3. **The title was always "Appointment tomorrow".** It now says "Appointment
   today" when the alarm and the appointment fall on the same date.
4. **The server's own email and SMS reminders had the same short-notice gap.**
   The nearest tier started at 30 minutes before the visit, so a booking made
   inside that window got no mail or text either. It now starts at 5 minutes.

What is still open, and cannot be closed by client code:

- **If the patient never opens the app, the doctor's booking never becomes an
  alarm.** The server cannot reach an APK. The honest options are a real push
  channel (FCM through the Capacitor push plugin, which means a Firebase project
  and a BAA question), or leaving email and SMS as the only channels that reach a
  closed tablet. Until one of those is chosen, this is the gap.
- **None of it has been observed on a device.** No APK has been installed on a
  real tablet, so the schedule, the permission prompt and the fire time are
  reviewed, not tested. `tests/` does not cover a Capacitor plugin that is not
  present in the test environment.
- ~~Alarm ids are positional~~ — **fixed in the working tree.** The id is now
  derived from the appointment's `id`, date, time and type, so a re-ordered list
  cannot move an alarm onto a different visit.

### 8.6.2 Who closes each open item

None of the rows below can be closed by code in this repository. Each one needs a
person, a service, a certificate or a decision from outside it. The table says who
that is. The steps to close each item, with the vendor and the evidence that counts
as done, are in **`OWNER-ACTIONS.md`**.

| Item | Who closes it |
|---|---|
| Dose ranges for ~10 drugs only | Pharmacy review. I will not invent doses. |
| 31 of 201 supportive-care entries lack text | Clinician writes the text. |
| 85 static interaction rules, never live | A licensed drug feed — money. |
| Dosing needs mg/m² and BSA, some free text | Clinical sign-off on a design change. |
| Over-reliance on advisory CDS | Clinic use policy and training. |
| Share-link expiry re-probe | One probe against the deployed host is still owed. |
| No WAF | A WAF service — money. |
| PHI key on the same host | KMS/HSM — money. |
| Inline styles (S4) | Pass 1 done in the working tree: 483 HTML attributes converted. 1,621 static + 89 dynamic in JS and 11 style blocks remain. Plan: `docs/CSP-STYLE-MIGRATION.md`. |
| One VM, RPO 24 h, RTO 4–8 h | A standby host — money. |
| Production runs systemd, not the container | A deploy decision. I cannot reach the server. |
| Certificate renewal + DuckDNS | DNS and certificate config. |
| Failed deploy can brick, restore is the only rollback | A blue/green deploy. |
| Data loss mitigated, not removed | A restore drill on a timer. |
| Unsigned Windows binaries | A code-signing certificate — money. |
| No installer, APK or update ever observed | A Windows PC and a tablet. |
| Deployed build drifts from the repo | A deploy of this commit. |
| Never used by a real clinic | A pilot clinic. |
| No BAAs | Legal work. |
| No signed risk analysis, no human pentest | People, then a date. |
| S8 deadline 2027-01-13 | Counsel's two answers. |
| EU/GDPR out of scope | A DPIA before any EU clinic. |
| Single-clinic by design | v3.0, a large build. |
| Four bundles, 15 copies of configs | A build step that generates them. |
| Apps not containerised | Container work. |
| API-only surfaces (breach register, HIPAA admin, DICOM STOW, 837P, FHIR allergy write) | A screen per surface. |
| Inventory checked from source, not by clicking | A device click-through pass. |
| 56 environment variables | A boot-time config check. |

## 8.7 The multi-dimension review: what 8.5 means, and what it does not

Every score in §3.8 answered one question: does the code do what this report says it does?
An independent multi-dimension review then read the same report as a medical system and
as a commercial product. It returned three numbers for the same code:

| View | Score | The question it answers | What moves it |
|---|---|---|---|
| Engineering artifact | **8.5 / 10** | Does the code do what the report says? | Nothing needed. Hold it. |
| Medical system | **5.5 / 10** | Can a clinic use it safely on a real patient? | Pilot, BAAs, disclosure decision, drug data — about 7 / 10 |
| Regulated commercial product | **3 / 10** | Can it be sold and supported at scale? | The four above, plus certificate, pentest, signed risk analysis, support organization, multi-tenancy |

The review's central sentence is the most important sentence in this edition:
**the code is far ahead of the clinical and regulatory evidence.** The 8.5 is not
wrong. It answers a narrower question than "is this ready for a patient?" The
self-ratings in §3.8 did not separate those questions. This section does.

### 8.7.1 Rating by dimension

| Dimension | Score | Why the review gave it | Where to check |
|---|---|---|---|
| Engineering quality | 8.5 / 10 | 351 commits, 19,359 server lines, 235 handlers, four apps, strong release discipline | Part 7, Part 4 |
| Security engineering | 8 / 10 | AES-256-GCM, PBKDF2, RBAC, TOTP, audit chain, ZAP scans; weakened by key on host and no WAF | §6.1, §6.2, §6.4, §8.6 |
| Clinical safety | 5 / 10 | Dose ranges for about 10 drugs; 85 static interaction rules; 31 supportive-care entries lack text | §7.5, §8.6 Clinical safety |
| Regulatory readiness | 3 / 10 | No BAAs, no signed risk analysis, no human pentest, no code-signing certificate | §6.5, §8.1.1 |
| Real-world validation | 1 / 10 | Never used on a real patient by a real clinic | §8.1 item 3, §8.6 Business |
| Scalability | 4 / 10 | Single-clinic by design; multi-tenancy is "not a config flag" | §8.6 Architecture |
| Reliability and operations | 5 / 10 | One VM, no warm standby, RPO 24 hours, RTO 48 hours | §5.3, §5.4, §8.6 Reliability |
| Documentation and governance | 9 / 10 | 3,935 lines of governance docs, risk register with evidence dates | §6.6, §11 |
| Commercial readiness | 3 / 10 | No pilot, no BAAs, unsigned installers, no sales or support organization | §8.6 Business |
| Publication value | 7 / 10 | Strong as an implementation and security case study; weak as a clinical efficacy paper | §8.7.4 below |
| Future relevance | 6 / 10 | Offline-first and data-residency needs are durable; blockchain anchoring was not | §6.3, Appendix D |

### 8.7.2 Green flags: what the review credits, and where the proof sits

These are the twelve strengths the review accepted as proven by this report, not
claimed. Each line names the section that holds the evidence.

1. **Encryption is real, not claimed.** Patient data is encrypted at rest with
   AES-256-GCM, a fresh IV per record, and an authentication tag. A test opens the
   raw database and confirms names and diagnoses are not plaintext (§6.2).
2. **Access control is enforced per query.** Role-based access is backed by
   ownership checks such as `WHERE doctor_id = ?`, not by hiding buttons (§6.1).
3. **The audit trail is technically credible.** Append-only, encrypted and
   hash-chained, with optional hash-only anchoring after the design was corrected
   (§6.3).
4. **Offline and LAN operation is a genuine differentiator.** A clinic with poor
   connectivity can run the server locally and connect the Doctor, Patient and Lab
   apps over the LAN (§5.3, §5.8).
5. **Data residency is addressed.** Production runs on a Lightsail VM in Mumbai,
   and the database file sits on a disk the operator controls (§5.3, §5.4).
6. **Testing depth is strong for a solo project.** Root suite **248/248** at
   2.7.13 (2026-12-17; previous 238/238 at 2.7.7), bundle API suite **42/42**,
   and 360 feature checks across four apps (§7.2, §4.17).
7. **Security testing found no authentication bypass.** ZAP active scanning passed
   120 rules, including SQL injection, XSS, SSRF, XXE and path traversal probes
   (§6.4).
8. **Release provenance is unusually mature.** A packaged binary reports the commit
   it was built from, tags are checked against versions, and SHA-256 checksums are
   published (§4.3, §4.11).
9. **The 2.7.13 data-safety work is meaningful.** The update script snapshots the
   database, patient and lab stores and chain before installing source, and
   recovery keeps a newer live database when a backup has fewer users (§4.16).
10. **The report is honest.** It names its own failures, including the public-chain
    disclosure, the missing pilot and the unsigned binaries (§8.6, §8.1).
11. **The operational cost is low.** Production runs on a $7/month VM with free
    TLS, DNS, uptime monitoring and error tracking (§5.3).
12. **Clinical surface is broad.** DICOM imaging, FHIR endpoints, HL7 intake,
    e-prescribing refusal instead of fake DEA numbers, tumour boards, caregiver
    access and claims (§7.4, Part 9).

### 8.7.3 Red flags: what the review names, and what closes it

Every red flag below maps to a row already in §8.6. None is new to this report.
The review's value is that it puts them in one ordered list and says out loud
which one is fatal for each purpose.

| Red flag | Why it matters | Where recorded | What closes it |
|---|---|---|---|
| No real clinical validation | The report says plainly the product has never been used on a real patient by a real clinic; rated high. The single biggest red flag for any medical publication | §8.1 item 3, P3 | A pilot: named clinic, signed scope, recorded use |
| Public blockchain disclosure | 1,008 anchored events carried 70 identifiers, including at least one live MRN. A public chain cannot be edited. The notification decision is open with counsel | §6.3, S8, §8.1.1 | Counsel answers Decisions A and B; then a notification decision. Deadline 2027-01-13 |
| Clinical decision support is thin | Dose ranges exist for about 10 drugs; every other drug returns `null` with no alert. The interaction engine has 85 hand-curated rules, not a live licensed feed | §7.5, C2, C1 | Pharmacy review; a signed range table; a licensed feed |
| Supportive-care content has gaps | 31 of 201 entries lack monitoring or contraindication text. The report refuses to fill them with placeholder text | §7.5, C4 | Clinician writes the 31 entries; then raise the test floor |
| HIPAA readiness is incomplete | No signed BAAs with Resend/Gmail, Cloudflare, GitHub or Sentry. Only AWS's BAA covers the region | §6.5, §8.1 item 2 | A signed BAA per subprocessor |
| PHI key sits on the host | One host compromise yields ciphertext and key. The report calls this the largest architectural compromise | §6.2, S2 | KMS/HSM custody of the key ring |
| Single point of failure | One VM, one operator, no warm standby, RPO 24 hours, RTO 48 hours in the review's reading (this report says RTO 4–8 hours in §8.6; the longer figure is the outside bound) | §5.9, O3, §8.6 | Snapshot add-on is now enabled (2026-12-17); next is a warm standby |
| Unsigned Windows binaries | SmartScreen says "Unknown publisher". SHA-256 verification is a workaround, not a substitute | P4, §8.1 item 4 | An OV/EV code-signing certificate |
| Multi-tenancy is not close | "Just add another tenant" is not a config flag and would be a large architectural lift | §8.4 v3.0, §8.6 | v3.0: per-tenant keys, storage and query boundary |
| Some testing was not re-run at 2.7.13 | **Closed in the working tree.** Dependencies were installed and the suites ran on 2026-12-17: root 248/248, bundle 42/42 | §4.17, §7.2 | Nothing for this item; keep the result in the release notes |
| The live audit chain has a gap | **Closed on the live VM on 2026-12-17.** The operator ran `scripts/audit-chain.mjs --reconcile` with the live paths; it archived the old chain (`chain.json.gap-2026-12-17T09-50-01`) and rebuilt 762 blocks from `audit_log`. `/health?deep=1` now reports `auditChain: valid` with 761 of 761 entries | §8.6 Reliability, §4.16, §4.17 | Add a daily cron check that alerts on a new gap |
| Production and repository drift | Production runs systemd from a checkout, not the Docker container in the repo, so "deployed" and "in the repo" are separate claims | §5.5, §8.6 | Run the container in production, or delete it from the repo |
| No WAF and no human pen test | Credential stuffing is slowed only by rate limits and TOTP; the ZAP runs are automated, not an assessor-led test | S5, §6.4, §8.1.1 | A WAF, and a scoped human pentest (`PENTEST-SCOPE.md`) |
| CSP still allows inline styles | Pass 1 in the working tree cut inline attributes from 2,193 to 1,710 (483 HTML attributes to 268 classes). 1,621 static + 89 dynamic in JS and 11 style blocks remain; the CSP header is unchanged | S4, §3.8.2, §4.17 | Finish passes 2–4, then tighten the policy (`docs/CSP-STYLE-MIGRATION.md`) |
| Blockchain added risk without proportional value | The audit chain became the source of the most serious issue, and anchoring was later retired from the active architecture | §6.3, Appendix D | Decided: anchoring is retired; record the lesson |

The review adds one correction of emphasis, not of fact: it reads the RTO as 48 hours,
where §8.6 states 4–8 hours for a practised restore and `SUPPORT-POLICY.md` is the
contract. Both numbers are in the report. The 48-hour figure is the safe planning
bound until a timed restore drill produces a better one.

### 8.7.4 What the rating really means for publication

The 8.5 is an engineering confidence score, not a medical-readiness score. It
measures whether the code does what the report says. It does not measure whether
the system improves patient outcomes.

> As a future publication, the defensible claim is: "We built and evaluated a secure, offline-first oncology EMR for low-connectivity clinics, and here is what broke, what we fixed, and what remains unsafe." That is a strong implementation and safety paper.
>
> The indefensible claim is: "This system is ready for clinical use and improves care." The report contains no pilot, no outcome data, no regulatory clearance, and no real-patient evidence to support that.

The review rates publication value 7/10 for exactly that reason: strong as an
implementation and security case study, weak as a clinical efficacy paper. I accept
that framing. The history chapters are the evidence for the defensible claim; this
chapter is the boundary of it.

### 8.7.5 The path from 5.5 to about 7 as a medical system

The review states the condition directly: fix the pilot, the BAAs, the disclosure
decision and the drug data, and the same system could move from about 5.5 to about
7 as a medical system. Without those, it remains an impressive prototype with
unusually honest documentation. In order:

| Step | What it is | Who does it | Evidence that counts as done |
|---|---|---|---|
| 1. Pilot | One named clinic uses it on real patients under a signed scope | Clinic and operator | A written record: dates, workflows, failures, fixes |
| 2. BAAs | Signed business associate agreement with every subprocessor | Legal and vendors | One signed document per vendor, dated |
| 3. Disclosure decision | Counsel answers Decisions A and B on S8 | Counsel | A written decision before 2027-01-13, then the action it requires |
| 4. Drug data | Dose ranges beyond ~10 drugs, a licensed interaction feed, the 31 supportive-care entries | Pharmacy, clinician, budget | Reviewed text and a dated feed, with tests raised to match |
| 5. Commercial blockers | Certificate, human pentest, signed risk analysis, standby host, container in production, tenant boundary | Money and people | The documents and a second clinic |

Steps 1 to 4 are the medical-system move. Step 5 is the commercial-product move,
and it is why the third number stays at 3/10 even after the medical score rises.

## 8.8 The honest closing note

Three months, one person, 351 commits, four apps, 235 endpoints, 56 env vars in `src`, 3,935 lines of governance, 1,008 audit events on a public chain that should never have carried identifiers.

The split in §8.6 is the whole story of the score. Nearly every engineering
weakness is measured, dated and scheduled — the risk register even enforces that
"closed requires evidence". The genuinely dangerous ones are external and cannot
be fixed in code: the S8 notification deadline, the total absence of real-world
use, the missing BAAs and the missing code-signing certificate. That is why the
engineering number is 8.5 and not higher — and why the multi-dimension view in
§8.7 gives the same code 5.5 / 10 as a medical system and 3 / 10 as a regulated
commercial product.

The thing I am most pleased with is not a feature. It is that the project now has a habit of asking "how do I know?" before "does it look done?". `check.mjs` is that habit. The `::error::` annotations are that habit. Refusing to publish on a red smoke is that habit. `build-info.json` is that habit. The 31 blank supportive-care entries are that habit too — the gap is visible instead of papered over.

The thing I am least pleased with is S8. It is the one item where the code being correct now does not undo what already left the building.

If you are reading this to decide whether to deploy it: for one clinic, one operator, one VM, it is real software with real safeguards, and `PILOT-PREP.md` tells you exactly what to check before a patient touches it. If you are reading this to decide whether to buy it as a regulated multi-tenant product: not yet. The report says so in three places because it is the most important thing in it.
