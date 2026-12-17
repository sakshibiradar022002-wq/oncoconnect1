# How to read this

I'm writing this the way I keep my own notes: numbered, in order, no marketing voice, and where a number exists I say where the number came from. If something was not tested, it says "not tested" instead of sounding tested. That rule is the whole reason this project got as far as it did — every time I let a claim run ahead of the evidence, the app bit me within a week.

So this document is three things at once:

1. A full history — what I built, in what order, and why each version exists.
2. An inventory — every system, every measured number, every file that matters.
3. An honest status — what is done, what is half-done, and what I deliberately left open.

If you want the bad news first, §8.6 is the complete weakness ledger: every
clinical, security, operational, distribution, compliance, architectural and
feature gap the report admits, in one table set, with what would close each one.
§8.7 is the multi-dimension review: the same code scored 8.5 / 10 as an
engineering artifact, about 5.5 / 10 as a medical system and 3 / 10 as a
regulated commercial product, with every green flag and red flag mapped to its
evidence in this report.

It covers the whole arc: the first HealthIO/OncoConnect line in August 2026, the reset into VELTRUVIA in September, every 2.x release, the cloud from Vercel and Render to a real Lightsail VM in Mumbai, and finally **v2.7.13** — the current release, running live on the VM, with the GitHub release still pending at the time of this edition.

**This edition is product version 2.7.13; the report edition label stays 2.7.7** in `docs/VERSIONS.md`, because the report edition and the product version are separate labels. The 7.0.2–7.0.4 numbers that
briefly sat in the manifests were a typing mistake, recorded in `docs/VERSIONS.md`; the
correct line is 2.7.x, and 2.7.13 is the version on all six manifests and in `GET /health`.
The hardening work published under 7.0.3 is still what it was — encrypted reset tokens,
fatal migrations, versioned schema migrations, thin clients with no bundled `src/`,
argon2id with rehash-on-login, a PHI key ring, an allowlist on every logged field, a
restore drill that restores a backup, and revocable image share links — but the label on
it was wrong, and the next release was 2.7.5, not 7.0.5.

So this edition does two things. It leaves the 2.x history as it was written, and it adds
the six releases that came after 2.7.1: **2.7.2** (the two advisories, the care gaps, the
8.5 re-rating), **2.7.5** (Doctor ships the backend, same-origin downloads), **2.7.6**
(the updater feeds actually shipped) and **2.7.7** (the release that carries all of it).
There is no 2.7.3 or 2.7.4: the work in between was version-bump churn on the download
page, not a release.

Then **2.7.8 to 2.7.13** closed the gaps a pilot clinic would hit first: desktop
e-mail verification, invoice delete and imaging merge, adaptive Android icons, the
Doctor web UI redirect, a live-server default in installed apps, and — in
2.7.13 — the data-safety, login, sync and recovery work that followed the live VM
data loss. Section 4.11 to 4.16 records each release in detail.

# The short version

If you only read one page, read this one.

- I started with a browser app holding patient data in `localStorage`, then rebuilt the back end so the data lived on a server, encrypted, behind real sessions and roles.
- That first real product shipped as **OncoConnect v1.0.0** on 31 August 2026: Node + Express + SQLite, AES-256-GCM for PHI, PBKDF2-SHA512 passwords, revocable sessions, RBAC, two installable PWAs, a Hardhat audit contract, and deploy paths for Vercel + Turso, Render, Fly.io and Railway.
- On 19 September 2026 I reset the delivery model: **VELTRUVIA v2.0.0**, four self-contained Electron apps (Server, Doctor, Patient, Lab) sharing one backend, one canonical source bundle, Windows installers, portable ZIPs and per-role Android apps.
- 2.0.x → 2.3 hardened it: Electron 35 with `node:sqlite`, QR phone pairing, LAN HTTPS, dosing safety, renal adjustments, waiting-room queue, ICS export.
- 2.4 and 2.5 were the trust release: every toast told the truth, every shared store got AES-256-GCM, sessions renewed themselves, Android reminders became real OS alarms.
- 2.6.x built the clinical surface that was missing — imaging with a DICOM viewer, 186 RxNorm CUI corrections, TOTP replay fix, hash-only chain anchoring — and then documented the one thing that cannot be undone: 1,008 audit events on Sepolia already carried 70 identifiers, including at least one live MRN.
- 2.6.9 was about weight and safety: the payload per app dropped from 87.9 MB to 39.3 MB, and the release job learned to refuse to publish without a green smoke test.
- **2.7.0** is the first release where a binary can prove the commit it was built from (`/health` reports `commit`, and the tag is checked against the version before packing), and it exists because the previous release run failed in two places I could only see through public check-run annotations.
- **2.7.1** answers a hostile read of that 2.7.0 report with four fixes rather than four paragraphs: browser sessions capped at 30 minutes idle / 12 hours absolute, a failed anchor turned into a 503 and a cron line, the anomaly scanner strict unless told otherwise, and an uncovered drug saying "not checked" instead of drawing a green pass.
- **2.7.2** closed the two high advisories that the report had named (`nodemailer` 10.6.2, `zod` 4.6.7, `npm audit --omit=dev` clean) and the last care gaps — scoring, co-signatures, alerting, tumour boards, caregiver access, claims, DICOM, a setup wizard — then re-measured the project at **8.5 / 10**.
- **2.7.5** stopped shipping a second program: Doctor starts the backend itself, headlessly, keeps it running after the window closes, and starts it at login. The same release put the download page on a same-origin `/dl` proxy with a fallback to the previous release, because a cross-origin download link that a browser blocks is a dead button.
- **2.7.6** made auto-update work for every build: all four `latest-*.yml` feeds are uploaded, the dashed filenames electron-builder actually emits are the ones matched, the Android job prepares its web payload before `cap add`, and a failing workflow step stops hiding its exit code.
- **2.7.7** is the release that carries all of it — six manifests at 2.7.7, installers, portable zips and both APKs published, and the changelog, checksums and APK links regenerated from the release itself rather than typed by hand.
- **2.7.8 to 2.7.12** fixed the desktop e-mail code field, added invoice delete and imaging merge, tracked adaptive Android icons, blocked the Doctor web UI in browsers, removed the hard-coded server address from docs and then baked a live-server default into installed apps, and moved the release workflow to Node 24 actions. Release run #34 from `bda31be` finished green in 25 m 51 s.
- **After 2.7.13 (working tree, unreleased):** the full suite ran green at 2.7.13 (root **248/248**, bundle **42/42**); an audit-chain check and reconcile script; a pharmacist-reviewed dose-range file path with zero invented doses; pass 1 of the CSP inline-style migration (483 attributes in 7 HTML pages to 268 classes); and a timed restore-drill record (rehearsal 12/12 in 3 s; workspace drill PASS in 0.2 s; VM drill PASS in 0.4 s with PHI decrypt ok). §4.17 records it.
- **2.7.13** is the data-safety release. The VM update script now snapshots the DB, patient/lab stores and chain before installing source; recovery keeps a newer live DB when a backup has fewer users; patient/lab stores are included in backups and restores; a stale login store heals from `kv_store`; an unreadable encrypted store is never overwritten; the offline queue is encrypted and owner-gated; appointment confirmation targets the right row and notifies the patient; schedule save normalises numeric fields and shows the real server error; and desktop session restore requires a live server session. The live VM runs 2.7.13 with 9 doctors and 9 patients. On 2026-12-17 the operator reconciled the audit chain, and `/health` reports `db:true`, `auditEntries:761`, `auditChain:valid` with 761 entries (before that: `gap` with 16 entries).

The honest score I gave myself at 2.6.8 was **7.8 / 10**; 2.7.0 was plumbing and did not move it; 2.7.1 was **8.1 / 10**, because the parts that were only quiet became checkable; **2.7.2 is 8.5 / 10**, with both advisories gone and the care gaps closed. 2.7.5–2.7.7 are packaging and release work, and 2.7.8–2.7.13 are fixes and data-safety work; they do not move the number. The other half of that sentence has not changed: it is genuinely good for one clinic and one operator, and not yet a regulated multi-tenant product. An independent multi-dimension review put the same code at **8.5 / 10 engineering, about 5.5 / 10 medical, 3 / 10 commercial** — the code is far ahead of the clinical and regulatory evidence. §8.7 records that review in full and gives the path from 5.5 to about 7 as a medical system.

# The numbers I can defend

Measured from this checkout on **16 December 2026** at v2.7.13, unless the row says
otherwise. Rows that come from an earlier measurement name the date, because a number
carried forward is a weaker claim than a number measured today.

| Measure | Value | Where it comes from |
|---|---|---|
| Commits in the history | 351 | `git rev-list --count HEAD` |
| Commits since the v2.7.2 tag | 69 | `git log --oneline v2.7.2..HEAD \| wc -l` |
| Diff for those 69 commits | 308 files, +35,766 / −2,028 | `git diff --shortstat v2.7.2..HEAD` |
| Diff since v2.7.8 | 26 commits, 148 files, +4,121 / −636 | `git diff --shortstat v2.7.8..HEAD` |
| Version tags | 21 local (v2.7.13 tag created locally, not pushed) | `git tag` |
| Server source | 63 files, 19,359 lines | `find … src -name '*.js'` |
| HTTP handlers | 235, across 29 route files | `grep '<name>Router\.(get\|post\|put\|patch\|delete)('` |
| Page JavaScript | 9,390 lines in 13 page modules | `public/js/page/*.js` |
| HTML pages | 2,784 lines | `public/*.html` |
| Root test files | 32 | `tests/*.test.mjs` |
| Environment variables read by code | 56 in `src`; 58 including the Electron layer | `grep process.env` |
| Root governance docs | 3,935 lines of Markdown | `cat *.md` |
| Published assets on v2.7.13 | not confirmed at the time of writing; the live VM runs 2.7.13 | GitHub Releases API / `/health` |
| Payload per desktop app (2.6.9+) | 39.3 MB, down from 87.9 MB — measured at 2.6.9, not re-measured at 2.7.13 | `npm run measure:size` |
| Root test suite | **248 / 248, 0 fail** at 2.7.13 on 2026-12-17 (32 files, 89.3 s); the previous 238/238 run was at 2.7.7 | `npm test` |
| Bundle API suite | **42 / 42, 0 fail** at 2.7.13 on 2026-12-17 (46.2 s) | `npm test` in the bundle |
| Feature verification | 90 checks on the Server bundle, 360 as designed across four | `scripts/verify-app.mjs` |
| Production advisories | 0 — measured at 2.7.2 after the upgrades | `npm audit --omit=dev` |
| Live VM health (2026-12-17) | version 2.7.13, `db:true`, 9 doctors, 9 patients, 761 audit entries, `auditChain:valid` with 761 entries after reconcile (2026-12-16: `gap` with 16) | `GET /health?deep=1` on the live VM |

# What v2.7.0 was, and what 2.7.1 changed

I want to be precise here, because "the last version" can sound like a feature release and neither of these two mostly is.

v2.7.0 contains the 2.6.9 work (smaller installs, safer publishing, the static site, the keystore lifecycle), plus the provenance stamp, plus the advisory patch, plus the four fixes that came out of the failed release run:

1. The packaged Server honours `PORT`, so the smoke test can boot it on the port it probes.
2. The smoke test no longer forces `NODE_ENV=production` on an install that has no `.env`, so it tests what a user actually gets.
3. The publish job passes `--repo` to `gh`, so it stops failing outside a git checkout.
4. Publish refuses to run at all unless the smoke job is green, and a red smoke now prints `::error::` annotations that can be read without admin access to the logs.

v2.7.1 is the release where that build report was read as an attack on itself. Half of the twenty findings were code, a quarter were decisions I cannot make in a patch, and the rest are money and people. The code half shipped:

1. **Sessions.** A browser session is 30 minutes idle and 12 hours absolute, and the idle path revokes the row so a replayed cookie stays dead. "Stay logged in" survives only for the desktop software (Electron user agent) and the native apps (`x-veltruvia-native`), which keep the 7-day sliding TTL. The login response now says which session the client got.
2. **Anchoring.** `GET /health/anchor` returns 503 on a failed send, a persistent head divergence past the grace window, or a chain that advanced with no successful anchor. `scripts/check-anchor-drift.mjs` turns that into a cron line. Anchoring still fails open, because a clinic should not stop working when Sepolia is unreachable — but the failure is now a number someone can see.
3. **The anomaly scan.** Strict is the default and `--no-strict` is the escape hatch, so a cron line cannot go mute by omission. The flag that had to be remembered is gone.
4. **Clinical honesty.** `dosage-check` returns `checked: false` plus a coverage block for a drug it does not know, and the CDS screen says "Not checked" in amber. `interactions` carries `{source, count, asOf, live: false}` so "no known interactions" stops reading as a guarantee.

No schema changed. No feature was removed. If 2.7.0 installs and runs for you, 2.7.1 installs the same way and reads the same data — it just logs you out of a browser faster, on purpose.
