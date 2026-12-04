# VELTRUVIA — Project Rating & Gap Recheck (v2.7.2)

**Date:** 2026-12-03 · **Version:** 2.7.2 (tagged locally; push pending) · **Scope:** this checkout,
the published v2.7.1 release, and the live site. Not a live-deployment audit of the clinic VM.

Every number below came from a command run in this checkout today, or from a URL fetched today.
Where something was not verified, it says so. Supersedes `reports/PROJECT-RATING-v2.7.1.md`
(2026-12-01, 8.1/10) and the §3.8.1 re-rating (8.4/10).

---

## 1. Scorecard

| Axis | v2.7.1 | §3.8.1 | **v2.7.2** | Basis |
|---|---|---|---|---|
| Functional breadth | 8.8 | 8.9 | **9.0** | 274 route handlers across 28 route files; 62 src files / 18,896 lines. Care gaps closed since v2.7.1: scoring, co-signatures, alerting, tumor boards, caregiver access, claims, DICOM, setup wizard, phone-width record view, FHIR AllergyIntolerance import |
| Test depth & reproducibility | 8.4 | 8.7 | **8.8** | Root suite **237/237** (0 fail), bundle **36/36** (Server), `verify-app.mjs` **90/90** (Server; other three are thin client bundles), `check.mjs` ALL CHECKS PASSED, `guard-canonical --all` clean, `version-labels` guard green. 29 root test files |
| Security engineering | 8.6 | 8.9 | **9.0** | TOTP mandate for privileged roles; session rotation on password change; EPCS refusal (no fake `DEA-TODO`); subject erasure with dry-run + backup; external audit sink; measured contrast 36/36 AA; nodemailer 10.6.2 + zod 4.6.7 → **0 high advisories** with `--omit=dev`. CSP Medium still open (`style-src 'unsafe-inline'`, 2,152 attrs + 11 blocks; migration plan in `docs/CSP-STYLE-MIGRATION.md`) |
| Regulatory / documentation | 8.0 | 8.3 | **8.4** | DATA-GOVERNANCE, RISK-REGISTER S4, ACCESS-CONTROL/DATA-FLOW fixes, CSP migration plan, version-labels guard. S8 disclosure and BAAs still open (decisions, not code) |
| Operations & release | 7.6 | 7.8 | **7.9** | Offsite-backup `--check` preflight; audit sink in `/health?deep=1`; erasure dry-run with backup; version tagged v2.7.2 (tag push pending — see §5). Release still hand-run on one VM |
| Maintainability | 7.2 | 7.4 | **7.5** | Audit scanner, erasure/contrast scripts, audit-sink module, version-labels guard, CSP style audit. Four bundles byte-identical under `check.mjs` |
| **Overall** | 8.1 | 8.4 | **8.5 / 10** | Better single-clinic software than §3.8.1; still not a regulated multi-tenant product — §4 |

The gain is incremental and honest: two high advisories closed, the care-gap list shortened,
and the versioning guard now catches label drift. Architecture did not change.

---

## 2. What was run for this score

| Command | Result |
|---|---|
| `npm test` (root, Node 24.x) | **237 / 237 pass**, 0 fail |
| `npm run check` | **ALL CHECKS PASSED** — 4 bundles identical, page scripts parse, icons correct |
| `npm run guard` | **Canonical bundle guard: worktree clean** |
| `npm run verify` (Server) | **90 / 90** feature checks passed |
| `npm run verify:doctor/patient/lab` | thin client bundles — skipped by design |
| `npm run contrast:check` | **36 pairs · worst 4.83:1 · all AA** |
| `npm run audit:styles` | 2,152 inline attrs + 11 blocks (unchanged; plan delivered) |
| `npm audit --omit=dev` (bundle) | **0 vulnerabilities** (nodemailer 10.6.2, zod 4.6.7) |
| `npm audit` (bundle, incl. dev) | 9 (6 moderate, 3 high — all dev/Electron tooling) |
| `git rev-list --count HEAD` | 282 commits |
| source measurement | 274 handlers / 28 route files / 62 src files / 18,896 lines / 55 distinct `process.env.*` / 2,298 governance-doc lines / 29 root test files |

**Not run here, therefore not claimed:** ZAP and `pentest:auth` (need clinic VM + real mail sink),
live probe of the clinic VM against this tree, fresh Sepolia replay (needs RPC + funds),
Android build (needs SDK; CI builds it), browser-based click-through. UI verification this round
was markup and JSON over HTTP plus the feature sweep, not eyes.

---

## 3. What changed since 8.4

### 3.1 Advisories closed
`nodemailer` 6.x → 10.6.2 and `zod` 3.x → 4.6.7. Both were the two "high, major-version"
items in `PROJECT-RATING-v2.7.1` §4 P1 #2. `npm audit --omit=dev` is now clean (0). The
major-version migration (error-shape changes across 24 route files, transport-option changes)
landed without breaking the 237-test root suite or the 90-check Server verification.

### 3.2 Care gaps closed
Scoring, co-signatures, alerting; tumor boards; caregiver access; claims; DICOM; setup wizard;
phone-width record view. These were the "remaining care gaps" named in commit `94e2641` and
the "make stored clinical data do work" batch (`1a964ce`). The clinical surface now does
something with the data it stores instead of storing it.

### 3.3 Versioning guard
`tests/version-labels.test.mjs` now locks the two-label contract (product version vs. report
edition) and fails on drift. Added in `0dcb5f1`. Green this run (237/237).

### 3.4 CSP audit scanner
`scripts/audit-inline-styles.mjs` + `docs/CSP-STYLE-MIGRATION.md` delivered (`040fd7f`).
Conversion deliberately a separate pass — 2,152 attributes + 11 blocks unchanged, which is
honest: the plan exists, the rewrite does not.

---

## 4. What is still missing — verified, by severity

### P1

1. **S8 notification decision.** Unchanged and unclosable by code: 1,008 anchored events carried
   70 identifiers, including at least one live MRN. Counsel decides whether that is a reportable
   disclosure. Hash-only anchoring going forward + disclosure pack are done.
2. **No BAA with any subprocessor** before real PHI: Resend/Gmail, Cloudflare, GitHub, Sentry.
   AWS covers the region. Dated items, still dated.
3. **No pilot clinic.** The software has still never been used on a real patient by a real
   clinic. The fixes make it safer to try; they do not substitute for the try.
4. **Tag push pending.** `v2.7.2` exists locally at `5912b6e` only; `git push origin v2.7.2`
   failed for lack of credentials. The release workflow (`.github/workflows/release.yml`) triggers
   on `v*` tag push and cannot be fired by the agent. See §5.

### P2

5. **Release page vs. release notes.** GitHub release body for v2.7.1 is auto-generated because
   the publish job has no checkout. Small fix: give the publish job a checkout.
6. **31 of 201 supportive-care entries** still lack monitoring/contraindication text (locked at
   ≥80 % coverage). Needs clinical input, not code.
7. **Dose ranges for ~10 drugs.** Largest clinical gap; now announces itself honestly.
8. **Share-link revocation (S9).** Bearer token, no verified revocation path.
9. **Unsigned installers.** No OV/EV certificate. SHA-256 verification on `verify.html` is the
   published workaround.
10. **PHI key on the host (S2), warm standby unwired, container not in production use, release
    still hand-run on one Lightsail VM with a rotating quick-tunnel URL.**
11. **Bus factor of one.** No second operator has run the release or restore procedure.

---

## 5. Pending manual action (agent-blocked)

- Tag push: run `git pull && git push origin v2.7.2` locally (credentials required).
- Optionally trigger `.github/workflows/release.yml` via GitHub Actions for tag `v2.7.2`
  or `workflow_dispatch`.
- The release workflow requires tag version == package.json version; now satisfied (2.7.2).

---

## 6. Honest bottom line

- **For one clinic, one operator, one VM:** this is now decent software with visible seams and
  a cleaner dependency story. The session model is defensible, the anchor cannot fail quietly,
  the anomaly scan cannot be muted, the CDS says "not checked", and the dependency tree is
  clean at the production boundary. The four apps verify 90/90 (Server) and the artifacts
  carry the commit they were built from.
- **For sale as a regulated multi-tenant product:** still no. One un-closeable disclosure
  history, no BAAs, no third-party penetration test, unsigned installers, single-tenant by
  construction. The score moved from 8.4 to 8.5 because the honest parts got more complete
  and two high advisories closed — not because the architecture changed.
- **Highest-value next actions, in order:** counsel's S8 decision; a pilot clinic with the
  current fixes installed; then the `nodemailer`/`zod`-class major upgrades are already done,
  so the next code batch is the CSP inline-style conversion. Two of those three are not code.

---

### Reproduce

```bash
cd "VELTRUVIA Server/resources/app" && npm ci --omit=dev
cd - && npm test                                  # 237/237
node check.mjs                                    # ALL CHECKS PASSED
npm run guard                                     # worktree clean
npm run verify                                    # 90/90 (Server)
npm run contrast:check                            # 36 pairs, all AA
npm run audit:styles                              # 2152 attrs + 11 blocks
cd "VELTRUVIA Server/resources/app" && npm audit --omit=dev   # 0 vulnerabilities
```
