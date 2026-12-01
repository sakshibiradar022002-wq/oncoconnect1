# VELTRUVIA — Project Rating & Gap Recheck (v2.7.1)

**Date:** 2026-12-01 · **Version:** 2.7.1 (published) · **Scope:** this checkout, the published
release, and the live site. Not a live-deployment audit of the clinic VM.

Every number below came from a command run in this checkout today, or from a URL fetched today.
Where something was not verified, it says so. Supersedes `reports/PROJECT-RATING-v2.6.8.md`
(2026-11-25, 7.8/10).

---

## 1. Scorecard

| Axis | v2.6.8 | **v2.7.1** | Basis |
|---|---|---|---|
| Functional breadth | 8.7 | **8.8** | 211 handlers across 24 route files. This release adds no surface, but the clinical surface stopped lying: `dosage-check` returns `checked:false` + a coverage block for a drug it does not know, and `interactions` labels itself static with a date |
| Test depth & reproducibility | 8.0 | **8.4** | Root suite **139/139** (was 124), bundle suite **36/36**, `verify-app.mjs` **360/360 across all four apps** — the Doctor/Patient/Lab bundles were run here for the first time, not inferred from identical source. Three new files lock the behaviours this release adds: session caps end-to-end with a real 63-second idle wait, anchor-health verdicts, and the drift script's exit codes |
| Security engineering | 8.3 | **8.6** | A browser session is now 30 min idle / 12 h absolute and the idle path **revokes the row**, so a captured cookie cannot be replayed; desktop and native keep the 7-day stay-logged-in promise. Two `--omit=dev` high advisories remain (`nodemailer`, `zod`), both major-version fixes — measured, not assumed |
| Regulatory / documentation | 7.8 | **8.0** | Session policy rewritten in `ACCESS-CONTROL.md` to match the code; the risk register and pentest scope describe the anomaly scanner as it now behaves (strict by default) instead of how it was invoked. S8 and BAAs unchanged — both are decisions, not code |
| Operations & release | 6.5 | **7.6** | v2.7.1 is **published** (CI run #11, 43 m 31 s, smoke reported `version 2.7.1 commit 7516746…`), 13 assets with `SHA256SUMS.txt`; the site is regenerated from that release and live, with 10 checksums on the verify page; the hero and changelog no longer advertise an older tag. Deployment is still hand-run on one VM |
| Maintainability | 7.0 | **7.2** | 54 src files / 16,458 lines, 211 handlers, 18 root test files, four bundles byte-identical under `check.mjs`, canonical guard clean. Slightly up because `scripts/check-anchor-drift.mjs` is a 90-line cron script rather than an alerting subsystem |
| **Overall** | 7.8 | **8.1 / 10** | Better single-clinic software than 2.7.0, still not a regulated multi-tenant product — §4 |

The jump is not "more features". It is four honest silences closed, and — for the first time —
evidence that the published artifacts, the site and the tree agree.

---

## 2. What was run for this score

| Command | Result |
|---|---|
| `npm test` (root, Node 24.22.1) | **139 / 139 pass**, 0 fail |
| `npm test` (in `VELTRUVIA Server/resources/app`) | **36 / 36 pass** |
| `node check.mjs` | **ALL CHECKS PASSED** — 4 bundles identical, page scripts parse, icons correct |
| `npm run verify` | **360 / 360** (90 checks × Doctor, Patient, Lab, Server) |
| `npm audit --omit=dev` (bundle) | **2 high, 0 critical** — `nodemailer` → 10.6.2 (semver-major), `zod` → 4.6.7 (semver-major) |
| `GET /health` on a booted 2.7.1 server | `{"ok":true,…,"version":"2.7.1"}` |
| `node scripts/check-anchor-drift.mjs` against that server | `[anchor] ok · mode=local-chain-only`, exit 0 |
| `curl https://veltruvia-wsrzjl.freebuff.site/changelog.json` | latest `v2.7.1`, **13 assets**, notes = the repo's release notes |
| `curl https://veltruvia-wsrzjl.freebuff.site/checksums.json` | `v2.7.1`, **10 files** |
| `sites_inspect` (production) | `published: true`, `deployed_at 2026-12-01T07:27:24Z` |
| source measurement | 211 handlers / 24 route files / 54 src files / 16,458 lines / 8,470 page-JS lines / 53 distinct `process.env.*` / 2,928 governance-doc lines / 208 commits |

**Not run here, therefore not claimed:** ZAP and `pentest:auth` (they need the clinic VM and a
real mail sink), a live probe of the clinic VM against this tree, a fresh Sepolia replay (needs RPC
and funds), the Android build (needs the SDK; CI built it), and any browser-based click-through.
UI verification this round was markup and JSON over HTTP plus the feature sweep, not eyes.

---

## 3. What changed since 7.8

### 3.1 The four silences, closed

1. **Sessions were 7 idle days for everyone, browser included.** Now: 30-minute idle (row revoked,
   `code:"idle_timeout"`), 12-hour absolute, and "stay logged in" only for the desktop software
   (Electron UA) and native apps (`x-veltruvia-native`). The login response states which session
   the client actually got, so a UI can stop implying a week. Locked by three tests in
   `server.api.test.mjs` and one wall-clock test in `session-caps.test.mjs`.
2. **A failed anchor left no trace.** `GET /health/anchor` answers 200/503 on failed sends, a
   persistent head divergence past `ANCHOR_DRIFT_GRACE_MIN` (15), or a chain that advanced with no
   successful anchor; `scripts/check-anchor-drift.mjs` (`npm run anchor:drift`) is the cron line.
   Anchoring still fails open by design; the failure is now a number.
3. **The anomaly scanner could be muted by forgetting a flag.** Strict is the default; `--no-strict`
   is the interactive escape hatch; `--print-cron` prints a line that cannot go mute. Tests assert
   both directions, which is the point — the old contract was a memory test.
4. **An uncovered drug looked like a pass.** `checked:false` plus `coverage {drugs, rulesAsOf, note}`,
   amber "Not checked" in the CDS screen, and every interaction result set carries
   `{source, count, asOf, live:false}` so "no known interactions" no longer reads as a guarantee.

### 3.2 Evidence that the pipeline is real now

- CI run **#11** completed in 43 m 31 s; smoke's own log line is
  `version 2.7.1 commit 7516746f2f2a06cd130b09e7b35858188551fe5b`. That is the provenance stamp
  doing what it was built for.
- The site was stale in two places that matter to a buyer: hero said v2.6.8-r1 and the changelog's
  newest entry was v2.6.8-r1. Both regenerated from the published release; the changelog now
  prefers the repo's `RELEASE-NOTES-<version>.txt` over GitHub's auto-generated body, so the page
  says what changed instead of "Full Changelog: …".
- The login card and the printed credential card hardcoded **v2.5.0**. The version is now read from
  `/health`; if the server cannot answer, the badge stays empty rather than printing a version that
  is not running.

---

## 4. What is still missing — verified, by severity

### P1

1. **S8 notification decision.** Unchanged and unclosable by code: 1,008 anchored events carried
   70 identifiers, including at least one live MRN. Counsel decides whether that is a reportable
   disclosure. Everything I can do — hash-only anchoring going forward, the disclosure pack — is
   done.
2. **Two high production advisories, both major upgrades.** `nodemailer` (process-global DNS cache
   reuses TLS `servername`, enabling cross-tenant SMTP credential disclosure) and `zod` (memory
   exhaustion on oversized constrained collections). Both fixes cross a major version: `zod@4`
   changes validation error shapes across 24 route files, `nodemailer@10` changes transport options.
   Not a patch-release change — it needs its own branch and a full smoke run.
3. **No BAA with any subprocessor** before real PHI: Resend/Gmail, Cloudflare, GitHub, Sentry. AWS
   covers the region. Dated items, still dated.
4. **No pilot clinic.** The software has still never been used on a real patient by a real clinic.
   The four fixes above make it safer to try; they do not substitute for the try.

### P2

5. **Release page vs. release notes.** The GitHub release body for v2.7.1 is auto-generated, because
   the publish job has no checkout and so cannot read `RELEASE-NOTES-2.7.1.txt`; the notes exist on
   the website's changelog but not on the release page. Small fix: give the publish job a checkout,
   or upload the notes as an asset and `gh release edit --notes-file`.
6. **31 of 201 supportive-care entries** still lack monitoring/contraindication text (locked at
   ≥80 % coverage). Needs clinical input, not code.
7. **Dose ranges for ~10 drugs.** The largest clinical gap and the one that now announces itself
   honestly instead of failing silently.
8. **Share-link revocation (S9).** Bearer token, no verified revocation path; expiry probe was due
   2026-12-02 and has not been run in this pass.
9. **Unsigned installers.** No OV/EV certificate. SHA-256 verification on `verify.html` is the
   published workaround, and it is not a substitute.
10. **PHI key on the host (S2), warm standby unwired, container not in production use, release
    still hand-run on one Lightsail VM with a rotating quick-tunnel URL.**
11. **Bus factor of one.** No second operator has run the release procedure or the restore
    procedure. `restore-plan.json` makes that trainable; it is still one person's memory.

---

## 5. Honest bottom line

- **For one clinic, one operator, one VM:** this is now decent software with visible seams. The
  session model is defensible in front of a clinician, the anchor can no longer fail quietly, the
  anomaly scan cannot be muted by an omission, and the CDS says "not checked" instead of "fine".
  The four apps verify 360/360 and the artifacts carry the commit they were built from.
- **For sale as a regulated multi-tenant product:** still no. One un-closeable disclosure history,
  no BAAs, no third-party penetration test, unsigned installers, single-tenant by construction.
  The score moved from 7.8 to 8.1 because the honest parts got more complete, not because the
  architecture changed.
- **Highest-value next actions, in order:** counsel's S8 decision; the `nodemailer`/`zod` major
  upgrades on their own branch; then a pilot clinic with the four fixes installed. Two of those
  three are not code.

---

### Reproduce

```bash
cd "VELTRUVIA Server/resources/app" && npm ci --omit=dev
cd - && npm test                                  # 139/139
node check.mjs                                    # ALL CHECKS PASSED
npm run verify                                    # 360/360 across four apps
cd "VELTRUVIA Server/resources/app" && npm test   # 36/36
npm audit --omit=dev                              # 2 high, 0 critical
node scripts/check-anchor-drift.mjs --url http://127.0.0.1:3000
curl -s https://veltruvia-wsrzjl.freebuff.site/changelog.json | head -40
```
