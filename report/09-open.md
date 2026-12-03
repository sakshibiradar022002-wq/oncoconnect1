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
| 6 | Warm standby | RTO 4–8 h today | Medium, one snapshot add-on to start |
| 7 | Container in production | Deployed ≠ in repo today | Medium |
| 8 | `nodemailer` and `zod` major upgrades | 2 high prod advisories, 0 critical (measured 30 Nov) | Medium, breaking changes |
| 9 | Argon2id password migration | Better than PBKDF2 today | Medium |
| 10 | Multi-tenant support | Currently single-clinic by design | Large, architectural |

## 8.3 The two advisories, named

Measured on 30 November in the shipped bundle with `npm audit --omit=dev`:

- **`nodemailer` ≤ 10.1.3 — high.**
- **`zod` < 4.6.6 — high.**

Zero critical. The critical one that was there earlier (`proxy-addr`) was patched on 30 November in commit `8d902d1`, along with two neighbours. The remaining two are major-version upgrades, which is why they are a planned piece of work and not a hasty patch: `zod@4` changes validation error shapes across 24 route files, and `nodemailer@10` changes transport options. Both need the full suite green before they land.

## 8.4 What I would ship next, in order

**v2.7.1 — done, and it was not just the release loop.** It shipped the four fixes a hostile read of this report demanded: browser sessions capped (30 min idle / 12 h absolute, revoked on idle), `/health/anchor` plus a drift cron script, strict-by-default anomaly scanning, and `checked: false` with a dated, static-labelled CDS. It also closed the loop it was planned for: 13 assets published, site regenerated from the release, 10 checksums on the verify page, hero and changelog no longer advertising an older tag.

**v2.7.2 — the two advisories, on their own branch.** `zod@4` and `nodemailer@10` are both major upgrades against two high-severity advisories measured on 1 December. They touch validation error shapes across 24 route files and the mail transport, so they get a branch, the full 139-test suite, the 360-check sweep and a smoke run before they go anywhere near `main`.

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
| **v7.0.3** | 2026-12-02 | Desktop 7.0.3 line: reset-token encryption, versioned migrations, argon2id with rehash-on-login, log allowlist, restore drill, revocable share links (S9) — published |

## 8.6 The honest closing note

Three months, one person, 208 commits, four apps, 211 endpoints, 45 env vars, 2,928 lines of governance, 1,008 audit events on a public chain that should never have carried identifiers.

The thing I am most pleased with is not a feature. It is that the project now has a habit of asking "how do I know?" before "does it look done?". `check.mjs` is that habit. The `::error::` annotations are that habit. Refusing to publish on a red smoke is that habit. `build-info.json` is that habit. The 31 blank supportive-care entries are that habit too — the gap is visible instead of papered over.

The thing I am least pleased with is S8. It is the one item where the code being correct now does not undo what already left the building.

If you are reading this to decide whether to deploy it: for one clinic, one operator, one VM, it is real software with real safeguards, and `PILOT-PREP.md` tells you exactly what to check before a patient touches it. If you are reading this to decide whether to buy it as a regulated multi-tenant product: not yet. The report says so in three places because it is the most important thing in it.
