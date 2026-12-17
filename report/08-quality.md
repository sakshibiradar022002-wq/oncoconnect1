# Part 7 — Quality gates, tests, and the code itself

## 7.1 The gate that runs on every change

`node check.mjs` is the cheapest and most valuable thing in the repo. Four checks, about two seconds:

1. **Syntax-parse every JS file in every bundle** (`src/` + `electron/`), using a real ESM parser, not a regex.
2. **Static await audit** — flags any `db.prepare(` call missing an `await`, plus promise-property bugs. This exists because a missing `await` on a prepared statement is a write that silently does not happen.
3. **Bundle drift** — `src/`, `electron/` and `public/` must be byte-identical across all four apps. It prints which app drifted and a short hash of each version, so the fix is obvious.
   - 3b. No nested junk trees inside bundles.
   - 3c. Every page script parses, including inline `<script>` blocks and `js/*.js`.
   - 3d. Builder config parity — `files`, `extraResources`, `asarUnpack` identical in all four.
4. **Icon sanity** — dimensions match filenames (192/512), maskable variants exist, no icon over 600 KB.

There is also `scripts/guard-canonical.mjs`, installed as a pre-commit hook, which refuses a commit that edits a client bundle directly. That hook is the reason the drift check almost never fires.

## 7.2 The test suites

| Suite | Count | What it covers |
|---|---|---|
| Root suite (`npm test`) | **248 / 248, 0 fail** at 2.7.13 on 2026-12-17; 32 files; 89.3 s. The previous 238/238 was at 2.7.7 | Hardening, imaging, anomaly scan, offsite backup, heartbeat, TOTP replay, artifact versions, session caps (with a real 63-second idle wait), anchor health, CDS coverage, version labels, clinical scoring, alerting, accessibility contrast, drug catalogue, audit-chain gap/reconcile, reviewed dose ranges |
| Bundle API suite | **42 / 42, 0 fail** at 2.7.13 on 2026-12-17; 46.2 s | API behaviour of the shipped bundle |
| Feature verification (`verify-app.mjs`) | **90 checks per app — 360 / 360 across all four** | Every feature, per role, over live HTTP |
| Auth flows (`pentest:auth`) | **35 pass / 0 warn / 0 fail / 0 skip** | Real TTL waits, mail sink, replay |
| Passive HTTP audit | **15 / 0 / 3** | Production headers and probes |
| ZAP baseline + active | **1M / 1L / 5I**, 120 rules pass | Injection classes, auth bypass |

The feature verification runner deserves a note because it is not a unit test. It boots its own server on a free port, seeds demo accounts, registers a patient, then walks every GET as every role — including the negative cases (patient hitting a doctor route must be 403, unauthenticated must be 401, a malformed token must be rejected). The imaging block alone is 20 checks: upload returns 201 with a sha256, gallery lists the study and a total, the file endpoint returns exactly the uploaded byte length, share returns a token, the share URL serves without a session, delete succeeds, patient and lab sessions get 403 on the gallery, five unauthenticated probes expect 401, a patient delete expects 403, malformed and unknown share tokens expect 404.

The a11y suite now loads each page's local `<link rel="stylesheet">` files into jsdom, because jsdom does not fetch external CSS and hidden panels exposed by the CSP migration showed up as false violations (32 / 32 pass with the real CSS).

The suite also caught its own blind spots twice:

- `npm test` was broken on Node 22 and 24 because it passed a bare `tests/` directory, which Node resolves as a module path. Fixed to an explicit glob, which is why the matrix (20/22/24) means something now.
- The imaging UI test asserted a share feature that had just been removed. Fixed by locking the removal instead of deleting the assertion.

## 7.3 CI

`.github/workflows/`:

- **`tests.yml`** — Node 20/22/24 matrix: repo gate, bundle suite, root suite.
- **`release.yml`** — `preflight → desktop (4 apps) → smoke → android → sign → publish`, plus `dry_run` and a manual `tag` input.
- **`cert-expiry.yml`** — monthly, warn-only, metadata only.
- **`uptime-watch.yml`** — scheduled health probe.

Rules I now treat as non-negotiable, all learned the hard way:

1. A red smoke must not publish. `publish.needs` includes `smoke`, plus an explicit refusal step.
2. A failure must be readable without admin access. `::error::` / `::notice::` annotations instead of relying on the log body.
3. A build must prove its commit. `build-info.json` + `/health`.
4. A tag that disagrees with the app version must stop the build, not rename the release.
5. Never re-publish a burned tag. Delete the draft, create the tag at the new commit.
6. Pin the runtime (`Node 22 LTS`, `electronVersion 35.7.5`). Unpinned toolchains produce unreproducible binaries.

## 7.4 The code, measured

Measured at v2.7.13 on 16 December 2026.

| Thing | Count |
|---|---|
| Route files | 29 |
| HTTP handlers | 235 |
| Server source files | 63 |
| Server source lines | 19,359 |
| Page JS modules | 13 files, 9,390 lines |
| HTML pages | 2,784 lines |
| Env vars read by code | 56 in `src`; 58 including Electron |
| Test files (root) | 32 |
| Governance docs | 3,935 lines |

Route files, by name, because the list is the product:

`admin`, `admin-dashboard`, `admin-ops`, `auth`, `billing-nccn-hipaa`, `blockchain`, `breach-notification`, `care-ops`, `clinical-features`, `clinical-scoring`, `clinical-support`, `dosing`, `email`, `email-otp`, `enhancements`, `eprescribing`, `fhir`, `hl7`, `hipaa-consent`, `images`, `interop`, `openapi`, `prescriptions`, `push`, `scheduling`, `sync`, `team`, `telehealth`, `tumor-board`.

There is no `blockchain` route on that list, and that is deliberate: anchoring was retired, the chain is a local file, and its state is reported by `/health` rather than by an endpoint. Appendix D records what still calls the old paths.

That is a wide surface for one product. It is also why the RBAC tests matter more than the feature count.

## 7.5 The clinical content, honestly counted

| Content | Count | Caveat |
|---|---|---|
| Drug interaction rules | 85 (37 severe) | Static, curated from labels; the API now says so and dates the table (`rules.asOf`) |
| Drugs with dose ranges | ~10 | Unlisted drugs return `checked: false` and the UI shows "Not checked" instead of an empty pass |
| Supportive-care entries | 201 | 31 lack monitoring text; 84.6% coverage, locked |
| RxNorm CUIs corrected | 186 | After an RxNav audit, reproducible via `npm run audit:cui` |
| Protocol templates | Stupp, TMZ maintenance, PCV, bevacizumab, supportive-care bundle | Dose review still required (mg/m² needs BSA) |
| Diagnostic/molecular fields | Encrypted per record | Free text where structured would be better |

The rule I applied throughout: **never invent clinical text to make a coverage number look better.** Blank is a gap a clinician can see; plausible filler is a gap nobody sees. That is why 31 supportive-care entries stayed empty and why the ~10 dose ranges are documented as a limitation instead of padded with guesses.

## 7.6 Mobile

Two Capacitor 8 shells, `mobile/patient` and `mobile/lab`. They are build targets, not checked-in projects:

- `npm run apk:patient` copies the shared UI into `mobile/patient/www`, syncs, then runs Gradle when an `android/` project and the SDK are present.
- Nothing in `mobile/` is deployable on its own.
- Release APKs are signed in CI from repository secrets; only the signed `app-release.apk` is publishable.
- Version stamped per release. The checked-in Gradle files read `versionName "2.7.13"` / `versionCode 20712`; `scripts/gradle-stamp.mjs` rewrites `versionCode` to 20713 in CI. The release build also adds `SCHEDULE_EXACT_ALARM` and `USE_EXACT_ALARM` to the manifest so reminders can be exact.
- Real OS-level alarms via LocalNotifications, so reminders fire with the app closed.
- Session refresh swapped in from a response header, so active users are not logged out monthly.

The APK sizes tell the story of the trimming work: 5.1 MB at 2.5.0, 6.0–6.1 MB at 2.6.8-r1. Slightly larger because the DICOM viewer and imaging UI arrived; that is a fair trade.

## 7.7 The site, page by page

| Page | What it does |
|---|---|
| `index.html` | Landing: "One clinic. Four apps. One encrypted backend." Roles, how it works, install steps, verify |
| `install.html` | Windows install, which file to pick, first-run (no default accounts), SmartScreen, where data lives, troubleshooting |
| `android.html` | The two APKs, what they are for, install |
| `verify.html` | Paste a file, get a SHA-256, compare with the release |
| `changelog.html` | Generated from the GitHub Releases API |
| `404.html` + `_worker.js` | A real 404, not a 200 with an error page |

Design constraints I set for myself: no analytics, no third-party runtime calls, no fake screenshots, and no version number in the markup that the page cannot read from the release itself. The last one came from a real bug — the page advertised v2.6.8 while production served 2.5.0 binaries. The fix was to stop hardcoding: `artifact-versions.js` reads `latest-<app>.yml` per card, and every version line ships hidden so a reader without JavaScript is told nothing rather than something stale.

## 7.8 The small things that were not small

The request asked for important *and* not-so-important things, so here is the list of fixes that will never appear in a feature list and each of which cost a real bug report:

- Favicons on every page, so a tab is identifiable.
- Cache-busting on page scripts after a stale-JS bug wasted an hour.
- A show-password toggle on all logins — accessibility, not security.
- Public-safe repo cleanup: no secrets, no `.env`, no IP addresses committed.
- Deleting accidental asar backups and scratch files (`drift-report.json`, `drift-scan`).
- Windows shortcut launchers (`.bat`) tracked, because "where do I click" is a real question.
- A trailing newline on `package.json` — the commit that sits at the v1 tag, which is a good reminder that release hygiene includes the boring parts.
- A "no uploads yet" warning instead of a false "verified copy".
- Login card showing which server the app is connected to, which ended a whole class of "it says wrong password" reports.
- Download page: small-phone tier, responsive QR popup, KPI strip that does not clip, one violet bar turned blue.
- The share link rendered as visible text instead of a readonly input, and kept on screen after the gallery refreshes.
- Duplicate script tags removed from `patient.html` (they raced the secure store).
- `apt`-style trivia: `.gitignore` entries so a generated `build-info.json` or `chain.json` cannot be committed by accident.
