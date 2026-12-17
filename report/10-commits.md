# Appendix A — Every commit in the v2 history

351 commits. The numbered table below is the first 206, newest first, as published in the v2.7.0 edition; the sections after it carry every commit that came later. This is the raw record the rest of this report is built from.

| # | Date | Commit | Subject |
|---|---|---|---|
| 1 | 2026-11-30 | 4f175c6 | Boot the smoke-tested Server on the port it is probed on, and teach publish where the repo is |
| 2 | 2026-11-30 | d2b6d49 | Default the release dispatch to the version the tree is on |
| 3 | 2026-11-30 | 5b5c6c6 | Bump every manifest to 2.7.0 so the provenance guard accepts v2.7.0 |
| 4 | 2026-11-30 | cdbce00 | Make released binaries prove the commit they were built from |
| 5 | 2026-11-30 | 8d902d1 | Patch the critical proxy-addr advisory and two neighbours |
| 6 | 2026-11-30 | f7e46d5 | Log the sweep in as a patient that demo mode actually creates |
| 7 | 2026-11-30 | f2deb55 | Point the release checklist at this repo |
| 8 | 2026-11-30 | 6e136a5 | Stamp the landing page's version from the release, not from memory |
| 9 | 2026-11-30 | ca88e37 | Prepare the 2.6.9 release |
| 10 | 2026-11-30 | ac7a1c4 | Serve the static site from a Worker that keeps real 404s |
| 11 | 2026-11-30 | 29bac8c | Add a static site generated from the release, not hand-typed |
| 12 | 2026-11-30 | 59fbdd7 | Measure the packaged payload and stop shipping sql.js twice |
| 13 | 2026-11-30 | 2c3357b | Harden releases, pin Node 22 LTS and document keystore lifecycle |
| 14 | 2026-11-29 | 5b285f0 | Unify download.html across all four bundles |
| 15 | 2026-11-29 | e954741 | Fix manual release publishing: don't rely on workflow-level env for the tag |
| 16 | 2026-11-29 | f309983 | Let the release run be triggered manually with a fresh tag name |
| 17 | 2026-11-28 | 1661593 | Upload release assets into a draft, then publish it |
| 18 | 2026-11-28 | 4e4064c | Give each desktop app its own build output folder in the release job |
| 19 | 2026-11-28 | f8c1aaa | Publish all four Windows builds and serve downloads from the GitHub Release |
| 20 | 2026-11-28 | b1467ed | Point the Windows download buttons at the portable ZIPs |
| 21 | 2026-11-27 | cf6bd9a | Align the patient app's Android platform with Capacitor 8 |
| 22 | 2026-11-26 | 22f2eb5 | Publish signed release APKs, not the debug build |
| 23 | 2026-11-26 | 9c1037b | Bump the mobile app versions to 2.6.8 so rebuilt APKs match the release |
| 24 | 2026-11-26 | 4762aa6 | Build each app from its own directory |
| 25 | 2026-11-26 | 1ebb739 | Say which platform the build targets, and stop using Windows paths in bash |
| 26 | 2026-11-26 | 5d16537 | Make the rebuild notes match the tree they describe |
| 27 | 2026-11-26 | f4433d5 | Give the server card the date its manifest carries |
| 28 | 2026-11-26 | d698674 | Record what the published manifest actually says |
| 29 | 2026-11-26 | 5c535e7 | Ship the download page with no version in its markup |
| 30 | 2026-11-26 | cc0f408 | Let the download page report the version the artifacts actually carry |
| 31 | 2026-11-26 | 2c644b6 | Re-verify the register's measurable claims instead of trusting them |
| 32 | 2026-11-26 | 1fd3d64 | Make npm test start on the Node versions CI actually runs |
| 33 | 2026-11-26 | dda6877 | Probe the imaging guards the sweep was trusting |
| 34 | 2026-11-26 | e104c21 | Find the deploy credentials where the operator actually keeps them |
| 35 | 2026-11-26 | 755bbf3 | Retract the imaging-coverage gap and record the sweep actually running |
| 36 | 2026-11-26 | 28560b9 | Correct the release-provenance finding with what production shows |
| 37 | 2026-11-26 | 8f0d63f | Stop the download page advertising the previous release |
| 38 | 2026-11-26 | 949b127 | Record the anomaly alert consumer as installed and firing |
| 39 | 2026-11-26 | 0219597 | Announce the anomaly verdict instead of only logging it |
| 40 | 2026-11-26 | 5317999 | Cite cron-fired runs as the anomaly job's evidence |
| 41 | 2026-11-26 | 60b3eaf | Record the anomaly cron as installed, with its first run |
| 42 | 2026-11-26 | c0b30e6 | Stop the anomaly job crying wolf every night it is installed |
| 43 | 2026-11-26 | fd373f2 | Make the anomaly scan actually alert when run from cron |
| 44 | 2026-11-25 | 705b5a8 | Stop the download page claiming checksums it cannot serve, and write the release notes and S8 pack |
| 45 | 2026-11-25 | c8a5324 | Lock the share-UI removal in the imaging test and record the v2.6.8 rating |
| 46 | 2026-11-25 | 654e8fd | Drop the Share control from the Imaging gallery |
| 47 | 2026-11-25 | 0a63e04 | Validate the share response and never render a blank link |
| 48 | 2026-11-25 | 4e73ef5 | Show the share link as visible text, not a readonly input |
| 49 | 2026-11-25 | 71dddb6 | Keep the share link on screen after the gallery refresh |
| 50 | 2026-11-25 | d28994c | Record the measured inline-style surface behind S4's acceptance |
| 51 | 2026-11-25 | d87f5ac | Record the VM-confirmed 35/0/0/0 auth-flow run |
| 52 | 2026-11-25 | 32e4f48 | Document the recovery-limiter trap in the §4b runbook and drop the stale pending row |
| 53 | 2026-11-25 | 8428bda | Automate the two expiry checks so §4 has no manual remainder |
| 54 | 2026-11-25 | c13c925 | Close S10: the Render deployment no longer exists |
| 55 | 2026-11-25 | b871923 | Record the VM confirmation of the clean auth-flow run |
| 56 | 2026-11-25 | 1713758 | Close S10 and the three §4 auth-flow warnings |
| 57 | 2026-11-25 | e7f579a | Close S11 after the TOTP replay fix passed its VM retest |
| 58 | 2026-11-24 | 12d4a5d | Name the recovery limiter when reset mail never arrives |
| 59 | 2026-11-24 | bc3ce94 | Stop the password-change flow reporting a false failure |
| 60 | 2026-11-24 | 200c004 | Make the TOTP replay flow use a fresh window after enrolment |
| 61 | 2026-11-24 | f06caee | Make TOTP codes single-use so an observed code cannot be replayed. |
| 62 | 2026-11-24 | f9bcd27 | Record the VM-verified auth-flow result and why the sink skipped once. |
| 63 | 2026-11-24 | 95bc87a | Run the mail-dependent auth flows with a loopback SMTP sink. |
| 64 | 2026-11-24 | 414421d | Automate the scriptable half of the manual auth pass. |
| 65 | 2026-11-24 | 961b9c8 | Record the affected-person floor for the Sepolia disclosure. |
| 66 | 2026-11-24 | 4521a3e | Keep the API scan on target and record what the active pass found. |
| 67 | 2026-11-24 | 64c62d6 | Make the Sepolia affected-person count computable without moving an identifier. |
| 68 | 2026-11-23 | ba8505a | Close out key custody and credential rotation in the risk register. |
| 69 | 2026-11-23 | c710b5b | Note that the offsite decryption key lives only on the VM. |
| 70 | 2026-11-23 | d239418 | Record production evidence for backups, imaging and deploy verification. |
| 71 | 2026-11-23 | cb8c8ff | docs(risk): O2 — the Healthchecks dead-man's switch is live |
| 72 | 2026-11-23 | d86285f | fix(backup): await the async exec and verify the snapshot before reporting success |
| 73 | 2026-11-22 | 0b2aff1 | Document the offsite job against the nightly dump, not restart snapshots. |
| 74 | 2026-11-22 | 8f6c312 | Word the empty-imaging warning as "no uploads yet" rather than a misconfig. |
| 75 | 2026-11-22 | 66b28dd | Warn when the imaging store is empty instead of reporting a verified copy. |
| 76 | 2026-11-22 | f033073 | feat(sepolia): replay the on-chain anchors and record what was published |
| 77 | 2026-11-22 | da31303 | fix(privacy): hash the anchored target id so Sepolia calldata never carries an MRN |
| 78 | 2026-11-22 | 289ac2e | fix: close the P0/P1 audit gaps in imaging, backups, contract and CI |
| 79 | 2026-11-22 | 9a6dfe3 | feat(imaging): ship the gallery UI, DICOM viewer and bulk seeder |
| 80 | 2026-11-21 | 30c109d | fix(ops): refuse placeholder heartbeat URLs instead of reporting success |
| 81 | 2026-11-21 | 56f4af1 | chore: bump all four bundles to 2.6.5 |
| 82 | 2026-11-21 | 7d5656d | fix(ops): let the anomaly scan ignore the pentest scanner's own IP |
| 83 | 2026-11-21 | 5de29b9 | fix(docs): point cron examples at the repo checkout, not the app dir |
| 84 | 2026-11-21 | 0bc9bf0 | feat(ops): close the monitoring, backup and passive-security gaps |
| 85 | 2026-11-21 | 51453d1 | fix(drugs): correct 186 RxNorm CUIs after an RxNav audit |
| 86 | 2026-11-21 | 37d4404 | docs(security): add DAST scope and a snapshot restore runbook |
| 87 | 2026-11-21 | e8860c8 | feat(quality): reject edits outside the canonical server bundle |
| 88 | 2026-11-21 | c1a54c7 | feat(drugs): resolve brand names and cover unlisted drugs from NLM labels |
| 89 | 2026-11-21 | 7626256 | fix(login): stop blaming the password for server-side failures |
| 90 | 2026-11-20 | 54f4053 | feat(ops): add secret rotation and a read-only restore drill |
| 91 | 2026-11-20 | 42b3513 | fix(ops): accept --reattach=<id> so dash-leading ids survive |
| 92 | 2026-11-20 | 2c72934 | feat(ops): add account/email-trace wipe script |
| 93 | 2026-11-20 | 80f52d2 | fix(web): surface real sign-in errors instead of the offline "no account" message |
| 94 | 2026-11-20 | 12340d8 | fix(deploy): never report an untested admin login as a pass |
| 95 | 2026-11-20 | 0422acc | fix(deploy): stop bash-sourcing .env when staging the new build |
| 96 | 2026-11-20 | 409c82c | fix(deploy): snapshot the staging DB with a single-quoted VACUUM INTO target |
| 97 | 2026-11-19 | 9a8ddd0 | docs(web): ship the docs page with the API surface this build mounts |
| 98 | 2026-11-19 | 2079572 | feat(web): link the Patient Windows installer from the download page |
| 99 | 2026-11-19 | 54f40b0 | feat(web): verify installer checksums in the browser |
| 100 | 2026-11-19 | fbfeb82 | fix(docs): repair the broken paths found in the audit |
| 101 | 2026-11-19 | eec9524 | docs(reports): rate v2.6.4 and recheck the remaining gaps |
| 102 | 2026-11-19 | cd73ca8 | fix: wire the imaging API, enforce the DB writer lock on every backend, and stop false-positive request rejects |
| 103 | 2026-11-19 | 61e9206 | ops: staged deploy + rollback, domain migration, and disclosure docs |
| 104 | 2026-11-04 | 976ae54 | VELTRUVIA v2.6.4 - Update download.html version to v2.6.4 |
| 105 | 2026-11-04 | 6878984 | Integrate images API with all 6 endpoints and patient gallery UI - VELTRUVIA v2.6.4 |
| 106 | 2026-10-17 | 10c756f | docs(reports): correct the stale test-count claim in the CCD addendum, re-render PDF |
| 107 | 2026-10-17 | daacb12 | docs(reports): record the patient-reported outcome pathway in the v2.6.3 rating |
| 108 | 2026-10-17 | 199a1fe | docs(reports): add v2.6.3 combined feature rating report and PDF |
| 109 | 2026-10-15 | a663a9d | fix(blockchain): stop dropping Sepolia anchors when audit records arrive together |
| 110 | 2026-10-15 | f26fa72 | fix(verify): register TEST001 before RBAC-checked checks — all 4 apps 70/70 |
| 111 | 2026-10-15 | b4039aa | fix(downloads,tests): correct Patient APK checksum chip; make suite port-safe |
| 112 | 2026-10-13 | 68879a9 | fix(reminders): enable reminders in the Android app instead of a dead-end alert |
| 113 | 2026-10-13 | 2493339 | ci: point check + test steps at the app directory |
| 114 | 2026-10-13 | 77820ef | fix: backup snapshots were landing mid-checkpoint — use VACUUM INTO |
| 115 | 2026-10-13 | a2bd7d7 | security: 7-day session TTL with scaled sliding refresh + uptime watch workflow |
| 116 | 2026-10-13 | 42356b0 | fix: test suite actually runs now — self-booting server, pinned demo password, test-mode limiter |
| 117 | 2026-10-13 | 8da4699 | fix: appointment loop closes — working cancel, single booking record, real pending count, no past slots |
| 118 | 2026-10-11 | 9693622 | fix: patient portal UX round — slot selection colors, portal-link removal, lab results to MRN, doctor-only prescriptions |
| 119 | 2026-10-10 | 68a6979 | feat: 10/10 pack — chain verifier page, critical lab alerts, medication adherence loop, demo seed |
| 120 | 2026-10-10 | ca11a05 | feat: welcome cards for Doctor + Patient portals, version/SHA badges on download page |
| 121 | 2026-10-10 | 02d9c4b | fix: sticky local ports + lab welcome card +favicons |
| 122 | 2026-10-08 | aefd47b | feat: lab report requests flow + installer fixes |
| 123 | 2026-10-07 | bcf2e36 | fix: client bundles missing electron-updater - app unable to boot |
| 124 | 2026-10-07 | 218363b | fix: https support for Lab/Patient desktop proxy + WS forwarder |
| 125 | 2026-10-07 | 7ca938d | chore: sync post-release hardening into repo (Oct 4-7 sessions) |
| 126 | 2026-10-04 | 378caa1 | chore: remove drift-report.json scratch file from repo |
| 127 | 2026-10-04 | 86da8d6 | chore: remove drift-scan scratch files from repo |
| 128 | 2026-10-04 | ea38174 | fix: restore TURN REST-auth and store hardening regressions from ac7a17f |
| 129 | 2026-10-04 | 1357014 | v2.5.0 release state: canonical bundles, electron-builder 26.17.0, repo publish channels |
| 130 | 2026-10-03 | ac7a17f | feat(telehealth): self-hosted TURN relay for video calls behind carrier NAT |
| 131 | 2026-10-03 | c9204eb | v2.5.0: encrypted PHI stores, booking guards, honest logins, native reminders |
| 132 | 2026-10-01 | e77fd64 | v2.4.0: stay-logged-in sessions, schedule dates, A4 reports, paper-Rx, lab-login fix |
| 133 | 2026-10-01 | aca395d | fix(download): tiny-phone tier and responsive QR popup |
| 134 | 2026-10-01 | 02bd2df | fix(download): KPI strip and phone mock no longer clip on narrow screens |
| 135 | 2026-10-01 | 818f337 | fix(appointments): booking accepts the slots the picker offers; reports open in-app |
| 136 | 2026-09-30 | 4a5f9ee | feat(ui): show which server the app is connected to on the login card |
| 137 | 2026-09-30 | ffa3f35 | style(download): last violet chart bar to the software's blue |
| 138 | 2026-09-30 | d1c48e0 | feat(download): re-skin to the software's blue palette; fix stale v1.0.0 badge |
| 139 | 2026-09-30 | 6003ead | chore(download): cache-bust download page scripts like the rest |
| 140 | 2026-09-30 | 6599071 | feat(register): real Resend button with live 30s countdown |
| 141 | 2026-09-30 | 478715e | fix(otp): rate-limit by email, not IP — shared networks no longer wait 10 min |
| 142 | 2026-09-30 | 0065242 | docs(download): describe email-code self-registration, not Welcome Cards |
| 143 | 2026-09-30 | e8c2e7d | fix(register): Resend link gives real feedback + 30s cooldown |
| 144 | 2026-09-29 | c92d5a5 | fix(security): remove dev-mode OTP fallback from all apps |
| 145 | 2026-09-29 | b603319 | chore: propagate canonical src + regenerated icons into all app bundles |
| 146 | 2026-09-29 | 133ebe4 | chore(brand): ship role logo icons in Doctor/Lab/Patient bundles; add lockfile |
| 147 | 2026-09-29 | a4edb78 | chore: drop intermediate _ico_*.png files from tracking |
| 148 | 2026-09-29 | c29b391 | feat(brand): VELTRUVIA logos as real install/launcher icons everywhere |
| 149 | 2026-09-29 | fa6643b | feat(download): hero mockup shows live server stats, not placeholders |
| 150 | 2026-09-29 | bd48e28 | fix(site): real 404 for unknown pages; release badge queries own repo; share meta |
| 151 | 2026-09-29 | 117daf8 | fix(download): QR codes encoded relative paths phones can't open |
| 152 | 2026-09-29 | 56f045b | feat(download): eye-catching v3 layer — orbs, shimmer hero, app mockup, stats |
| 153 | 2026-09-29 | 58327b8 | chore(download): Doc card shows only Download for Windows + Portable ZIP |
| 154 | 2026-09-29 | 6253724 | chore(download): inline the server buttons into the Doc download section |
| 155 | 2026-09-29 | e76f5b7 | chore(download): remove the checksum verification section |
| 156 | 2026-09-29 | d5771cd | feat(download): fold server downloads into the VELTRUVIA Doc card |
| 157 | 2026-09-29 | 49bc144 | chore(download): drop the Complete Pack highlight card |
| 158 | 2026-09-29 | 92ad424 | feat(brand): official VELTRUVIA logo family across all apps |
| 159 | 2026-09-29 | 5cc5fe5 | feat(download): premium visual redesign of the download page |
| 160 | 2026-09-29 | 37cb6c0 | fix(download): role-first layout; remove LAN QR block; fix stuck QR panels |
| 161 | 2026-09-29 | a337583 | feat: "get everything in one file" download card + Complete-Share zip |
| 162 | 2026-09-29 | d63719c | docs: chronicle the Sep 28-29 session in DEPLOY-AWS.md |
| 163 | 2026-09-29 | 3b4a9e7 | feat: offline-sync hardening, patient password reset, lab registration; fix SecureStore queue wipe + save-patient RBAC |
| 164 | 2026-09-28 | 15882d6 | Fix cross-tenant attachment exposure, header injection, JWT alg pinning |
| 165 | 2026-09-28 | 7d63af7 | Document the honesty audit in DEPLOY-AWS.md |
| 166 | 2026-09-28 | 2a52615 | Add monthly truth-check task; fix slot-refusal lie it caught on day one |
| 167 | 2026-09-28 | e93bf48 | Final truth-audit pass: Electron clean, team invites made honest |
| 168 | 2026-09-28 | 22a08fa | Server never fakes success: honest SMS, reminders, stores, and health |
| 169 | 2026-09-28 | 63d00a5 | Never fake success: every toast now tells the truth about delivery |
| 170 | 2026-09-28 | 28b59c6 | Fix 10 real usability flaws across all four apps |
| 171 | 2026-09-28 | 75bd1b4 | Show-password toggle on all logins + public-safe repo cleanup |
| 172 | 2026-09-28 | 65abcc7 | chore: drop accidental asar backups from tracking (gitignored) |
| 173 | 2026-09-28 | bb58a4c | docs: upgrade paths (paid items) + multi-clinic playbook + free audit results |
| 174 | 2026-09-27 | a3b8dc8 | v2.3.1: cloud hardening + Sepolia audit anchoring + free code signing |
| 175 | 2026-09-23 | b61244f | v2.3.0: renal dose adjustments, duplicate-therapy check, waiting-room queue, ics export, SignPath pre-wire |
| 176 | 2026-09-23 | 005f296 | v2.2.0: dosing safety engine, attachments UI, ranges admin, push self-test |
| 177 | 2026-09-23 | bdc98bd | v2.1.1: fix delta-check timestamp filter + range check with unknown DOB + attachment tamper 500 |
| 178 | 2026-09-23 | ac61ea4 | v2.1.0: trends, voice dictation, print/PDF, attachments, delta-check, lab instrumentation |
| 179 | 2026-09-23 | 8e8892c | Docs: HIPAA §164.312 controls crosswalk, CA cert path, TLS-LAN live guide |
| 180 | 2026-09-23 | 366c493 | v2.0.5: QR pairing + LAN HTTPS sidecar + local QR everywhere |
| 181 | 2026-09-22 | df88e2d | Sync pinned electronVersion builder configs across all bundles |
| 182 | 2026-09-22 | c6fd222 | Pin electronVersion 35.7.5 in builder configs (root cause of stale runtime) |
| 183 | 2026-09-22 | 0a028be | Bump to 2.0.4 with Electron 35 dependency (completes the backend switch) |
| 184 | 2026-09-22 | 4621750 | Upgrade Electron to 35 so the DB runs on node:sqlite, not sql.js snapshots |
| 185 | 2026-09-22 | d041d8e | Harden production behavior: real prod mode, OTP echo disabled, secret rotation tooling |
| 186 | 2026-09-20 | 074a473 | Document the free cloud-tunnel route (A+) in CONNECT-ANYWHERE |
| 187 | 2026-09-20 | 967d00d | Add one-scan phone pairing QR + CONNECT-ANYWHERE sharing guide; split per-app update feeds |
| 188 | 2026-09-19 | dd414ec | Fix CI staging: sign CI-generated APKs, stage desktop artifacts by prefix |
| 189 | 2026-09-19 | af99796 | Fix release CI: no implicit publish, generated android projects, signing secrets |
| 190 | 2026-09-19 | eaa9376 | Restart-safe single-instance lock + security headers on packaged static server |
| 191 | 2026-09-19 | 57dbf25 | Fix download-page CSP violations and report server version via /health |
| 192 | 2026-09-19 | e2c527e | Make releases actually downloadable: fix repo targets, ship installers + portable zips |
| 193 | 2026-09-19 | 902133b | Release 2.0.0: signed metadata, per-role mobile bundles, corrected build docs |
| 194 | 2026-09-19 | f0619e1 | Harden DB against mid-write corruption; isolate verifier from live server |
| 195 | 2026-09-17 | 5e3e8b6 | Fix CI hang: force-exit test runner and add timeouts |
| 196 | 2026-09-17 | 56f3e41 | Fix CI: run npm test from repo root where the runner lives |
| 197 | 2026-09-17 | 96eaeb3 | Ignore test-run runtime store and prune stray download binaries |
| 198 | 2026-09-17 | 39fd569 | Sync hardening changes across all four app bundles |
| 199 | 2026-09-17 | 7b0d174 | Harden suite for production: recovery, backups, auto-update, CI |
| 200 | 2026-09-12 | 204b66d | Prune stale and broken files; keep every essential one |
| 201 | 2026-09-12 | 101207f | Track Windows shortcut launchers |
| 202 | 2026-09-12 | 93ec2d6 | Ignore verifier-generated chain.json runtime files |
| 203 | 2026-09-12 | cee08a7 | Activate the shared audit chain for server-side audited actions |
| 204 | 2026-09-12 | 37fcf05 | Lock down unauthenticated sync routes and fix Electron shell bugs |
| 205 | 2026-09-12 | fea571d | Fix legacy plaintext account lockout and login-flow correctness |
| 206 | 2026-09-12 | 9cf2090 | Harden security, unify bundles under tooling, and add quality gates |

### 2.7.0 → 2.7.1 (2026-11-30 → 2026-12-01)

| SHA | Date | Subject |
|---|---|---|
| `4f175c6` | 2026-11-30 | Boot the smoke-tested Server on the port it is probed on, and teach publish where the repo is |
| `7516746` | 2026-12-01 | Make the four silences from the 2.7.0 review audible, and cut 2.7.1 |
| `fbae00a` | 2026-12-01 | Stop the site and the login card from showing versions that are not running |

### 2.7.1 → 2.7.7 (2026-12-01 → 2026-12-11)

117 commits, newest first. These are the commits that produced 2.7.2, 2.7.5, 2.7.6 and 2.7.7.

| SHA | Date | Subject |
|---|---|---|
| `12d41c8` | 2026-12-11 | Refresh site release pages for v2.7.7 |
| `dcf1fa5` | 2026-12-10 | Update Freebuff site to v2.7.7 with new SHA-256 checksums |
| `5e2a75d` | 2026-12-10 | Release 2.7.7: bump version and refresh download page proxy fallback |
| `40a1bbb` | 2026-12-10 | Update download page to v2.7.6: default badge, cache-bust, proxy fallback |
| `241adcb` | 2026-12-10 | Update Freebuff site to v2.7.6 download links and checksums |
| `9073f3b` | 2026-12-10 | Fix updater feed rewrite: match the dashed filename electron-builder actually emits |
| `535b39a` | 2026-12-10 | Fix release upload list to ship all four updater feeds |
| `793f428` | 2026-12-10 | Prepare the Android web payload before cap add, so the APK job can build |
| `df642b8` | 2026-12-10 | Repair the release workflow so GitHub can read it again |
| `d5511d1` | 2026-12-10 | Release 2.7.6 so the fixed updater feeds can ship |
| `cc86797` | 2026-12-10 | Make app updates work for every build, and stop hiding failed codes |
| `1a5e729` | 2026-12-06 | Ignore Python bytecode next to the report builders |
| `0f80ca4` | 2026-12-06 | Publish Appendix D as an appended PDF without touching the v7.0.3 edition |
| `aab084a` | 2026-12-06 | Add the per-app feature inventory as Appendix D |
| `e807c30` | 2026-12-06 | Pre-fill the four outbound messages so sending them is copy-paste |
| `469187b` | 2026-12-06 | Record 2026-12-06 pentest evidence for 2.7.5 |
| `e6ce9e7` | 2026-12-06 | Track the BAA and compliance-chain gates, and date the administrative checklist |
| `317f560` | 2026-12-06 | Add cloud-first server discovery, audit-chain upload and local-to-cloud migration |
| `f46e258` | 2026-12-05 | Merge the Server card into Doctor on the download page |
| `1b1e73b` | 2026-12-04 | Fix android signing: inject release signing config after cap add android |
| `c37797d` | 2026-12-04 | Fix android CI build: recreate android dir and use gradlew on Linux |
| `8250072` | 2026-12-04 | Remove 'Verify checksum' links from download pages |
| `5192938` | 2026-12-04 | Serve rebuilt APKs (Veltruvia icon) from local /downloads |
| `40f52e2` | 2026-12-04 | Use brand logos as app icons: per-app .ico for Windows exe, Android mipmap icons |
| `ed8b763` | 2026-12-04 | Fix mobile overlap: wrap card header, remove negative margin |
| `2166ec5` | 2026-12-04 | Restructure card header: move badge inline so icon/title have room |
| `89eed3b` | 2026-12-04 | More space in Doc card header |
| `35f8037` | 2026-12-04 | More breathing room in download card header area |
| `b848180` | 2026-12-04 | Tidy download page spacing (neater card layout) |
| `4380480` | 2026-12-04 | Merge Server into Doctor on the download page (Doctor now ships the backend) |
| `69a344c` | 2026-12-04 | Sync download.html badge to all bundles; add embedded backend src/ to Doctor bundle |
| `4c67ae6` | 2026-12-04 | Show v2.7.5 in the download page version badge by default |
| `828543b` | 2026-12-04 | Refresh site changelog and checksums for the v2.7.5 release |
| `9d901c9` | 2026-12-04 | Repair the mobile lockfiles so the Android job's npm ci installs |
| `27e3277` | 2026-12-04 | Repair the Server bundle lockfile so npm ci installs |
| `02bc062` | 2026-12-04 | Record the 7.0.x product labels as an error so 2.7.5 is a correction, not a rollback |
| `598d6d8` | 2026-12-04 | Record the v2.7.5 release commit in VERSIONS.md |
| `dc2f8f0` | 2026-12-04 | Release v2.7.5: embedded Doctor backend, same-origin downloads |
| `ec921b8` | 2026-12-03 | Add same-origin /dl proxy for release assets; point download links at it |
| `ea02c21` | 2026-12-03 | Bump download-page cache bust version |
| `74f9ab2` | 2026-12-03 | Fix download page: remove download attr (CSP-safe), remove leftover PWA button |
| `bdc8962` | 2026-12-03 | Fix download page: pin links to v2.7.1 release, remove PWA banner |
| `5912b6e` | 2026-12-03 | Bump project version to v2.7.2 |
| `ba06c95` | 2026-12-03 | Rename merged report to v2.7.2 |
| `69379fe` | 2026-12-03 | v2.7.2 — merge reports and push all changes |
| `4624f92` | 2026-12-03 | Update report scorecard with post-hardening re-rating (8.4/10) |
| `040fd7f` | 2026-12-03 | Add CSP style-src audit scanner and migration plan (scorecard item 11) |
| `7834f53` | 2026-12-03 | FHIR AllergyIntolerance import + measured contrast + audit sink + erasure + offsite preflight |
| `1df53e9` | 2026-12-03 | Mandate 2FA for privileged roles, rotate sessions, refuse fake EPCS |
| `76c2348` | 2026-12-03 | Add page 58 with the corrected 8.3 scorecard |
| `af7ab96` | 2026-12-03 | Replace the board screenshot with the 1440px render |
| `0dcb5f1` | 2026-12-03 | Close the gaps the whole-system rating named |
| `4d15fee` | 2026-12-03 | Extend the build report to v2.7.13 with Part 9 on pages 52–57 |
| `94e2641` | 2026-12-03 | Close the remaining care gaps: boards, caregiver access, claims, DICOM, setup |
| `1a964ce` | 2026-12-03 | Make stored clinical data do work: scoring, co-signatures, alerting |
| `fe7d719` | 2026-12-02 | Update VELTRUVIA-Build-Report-v2.7.0.pdf with all Dec 2 updates (gate 6, audit-chain, pilot readiness) |
| `a5f22d5` | 2026-12-02 | Add complete build report PDF (original 48 pages + Dec 2 updates) |
| `4c9f1e3` | 2026-12-02 | Add reconstructed PDF of VELTRUVIA Build Report v2.7.0 |
| `d629d9c` | 2026-12-02 | Add VELTRUVIA Build Report v2.7.0 as markdown (extracted from PDF) |
| `08a9c58` | 2026-12-02 | Add build report update (2 Dec 2026) - gate 6, audit-chain, pilot readiness |
| `3df3783` | 2026-12-02 | Add pilot status report PDF and draft emails (counsel, pentest RFQ, BAA) |
| `4d60979` | 2026-12-02 | Clean up diagnostic code from green smoke harness |
| `96cf993` | 2026-12-02 | Gate 6 closed: dated green smoke run (4/4, 19.2s) |
| `640b4bd` | 2026-12-02 | Verify consultation note via SecureStore (LS), not raw localStorage |
| `2357e59` | 2026-12-02 | Diagnose consultation note persistence failure |
| `6a598f5` | 2026-12-02 | Make consultation smoke robust to hidden textarea |
| `387f7f0` | 2026-12-02 | Open patient record via openRecord() and diagnose if shell stays closed |
| `0a3689b` | 2026-12-02 | Probe admin accounts to pick the one matching the creds file |
| `6880988` | 2026-12-02 | Surface in-page login error message in smoke harness |
| `9975ea1` | 2026-12-02 | Remove stray EOF line from pilot-smoke spec |
| `86b6b26` | 2026-12-02 | Fix audit-chain quarantine TDZ bug, make gate-6 smoke runnable + paste-proof |
| `ab25140` | 2026-12-02 | v7.0.3: version everywhere, compliance chain recorded where the operator will see it |
| `9346401` | 2026-12-02 | S9: revocable share links, resolved by index instead of a full decrypt scan |
| `ebe1642` | 2026-12-02 | Cache-bust the imaging module after the share removal |
| `4d2e903` | 2026-12-02 | Imaging: drop the share UI that the recovered module reintroduced |
| `cfb20b9` | 2026-12-02 | Restore drill: accept the nightly .tar.gz archive |
| `7008436` | 2026-12-02 | Restore drill: cron-safe ledger under data/ |
| `f5d37d7` | 2026-12-02 | Phase 6: scheduled restore drill with a drill log |
| `35f2484` | 2026-12-02 | Bump ws 8.21.0 -> 8.23.1 (GHSA-37g9-w4hg-h9qr) |
| `36df0fa` | 2026-12-02 | Phase 4/5/6: auth+crypto choke points, retire anchoring, log hygiene |
| `fc9bc7b` | 2026-12-01 | Phase 3 + Phase 5: tenancy ADR + retire blockchain anchoring |
| `ea587f4` | 2026-12-01 | Bump project version 2.7.1 -> 2.7.2 |
| `4bdd2bd` | 2026-12-01 | Merge remote imaging recovery commit (keep v=2.7.1) |
| `2058610` | 2026-12-01 | Recover uncommitted imaging-gallery work (share links + DICOM viewer) |
| `b6238bb` | 2026-12-01 | Recover uncommitted imaging-gallery work (share links + DICOM viewer) |
| `20d65d4` | 2026-12-01 | Phase 1 Step 4: delete sync-bundles.mjs and per-bundle package-lock.json |
| `1c8a8c0` | 2026-12-01 | Fix admin-login smoke test: auto-detect admin email + password file |
| `7bf0826` | 2026-12-01 | sync: propagate Step 3 thin-shell changes to client bundles |
| `d2e515c` | 2026-12-01 | Phase 1 Step 3: clients point loadURL at the API origin (thin shell) |
| `737acc4` | 2026-12-01 | Phase 2: versioned migrations via PRAGMA user_version |
| `c4dfe3a` | 2026-12-01 | Merge pull request #14 from sakshibiradar022002-wq/phase/1-one-copy |
| `6af4d75` | 2026-12-01 | Phase 1 Step 2 follow-up: stop verifying client bundles that no longer ship src/ |
| `2a1bd27` | 2026-12-01 | Merge pull request #13 from sakshibiradar022002-wq/fix/p0-1-expired-test |
| `e83af80` | 2026-12-01 | Phase 1 Step 2: extract server/ as the only home of src/ |
| `1719b3f` | 2026-12-01 | Phase 1 Step 1: gate canonical bundle guard in CI |
| `7577e2e` | 2026-12-01 | P0.1 Step 3: add expired-request tests (OTP + reset token) |
| `edae627` | 2026-12-01 | Merge pull request #12 from sakshibiradar022002-wq/fix/patient-reset-token-ui |
| `4f77305` | 2026-12-01 | Patient app: capture reset token and let patient set own password |
| `d40eeec` | 2026-12-01 | Merge pull request #11 from sakshibiradar022002-wq/fix/p0-1-step3-tests |
| `2ffee2e` | 2026-12-01 | P0.1 Step 3: add cross-doctor access test |
| `8320a4c` | 2026-12-01 | Merge pull request #10 from sakshibiradar022002-wq/fix/p0-1-step2-reset-token |
| `d638dd5` | 2026-12-01 | P0.1 Step 2: patient sets their own password via single-use reset token |
| `4d3ec7d` | 2026-12-01 | Merge pull request #9 from sakshibiradar022002-wq/fix/p0-2-loud-migrations |
| `fc5b947` | 2026-12-01 | Make silent migration failures loud (P0.2) |
| `ca186c8` | 2026-12-01 | Merge pull request #8 from sakshibiradar022002-wq/fix/p0-plaintext-password |
| `c1fe43e` | 2026-12-01 | Stop storing patient passwords in plaintext |
| `d331d08` | 2026-12-01 | Merge pull request #7 from sakshibiradar022002-wq/docs/rebuild-plan |
| `09470c8` | 2026-12-01 | Add the sequenced rebuild plan |
| `d9be77a` | 2026-12-01 | Merge pull request #6 from sakshibiradar022002-wq/docs/s8-counsel-brief |
| `1f39847` | 2026-12-01 | Add the S8 decision brief written for counsel |
| `a8c036f` | 2026-12-01 | Merge pull request #5 from sakshibiradar022002-wq/fix/deploy-ships-scripts |
| `f0bc7f4` | 2026-12-01 | Ship the operational scripts on deploy |
| `94cfb1a` | 2026-12-01 | Merge pull request #4 from sakshibiradar022002-wq/fix/advisories |
| `2a693f3` | 2026-12-01 | Record the production restore drill, which passed with the real key |
| `99010e4` | 2026-12-01 | Clear all dependency advisories and record a restore drill |
| `a2f7692` | 2026-12-01 | Rate 2.7.1 at 8.1 and record why the number moved |
| `fbae00a` | 2026-12-01 | Stop the site and the login card from showing versions that are not running |


### 2.7.8 → 2.7.13 (2026-12-14 → 2026-12-16)

26 commits, oldest first. These are the commits that produced 2.7.8, 2.7.9, 2.7.10,
2.7.11, 2.7.12 and 2.7.13.

| Commit | Date | Subject |
|---|---|---|
| `b2fffcb` | 2026-12-14 | Release workflow: default tag input is v2.7.8 |
| `1e84f36` | 2026-12-14 | Merge imaging scans and reports in patient profile; remove top-level Imaging nav; update invoice/print and video signaling |
| `7e53f21` | 2026-12-14 | Add invoice delete endpoint and tax/discount prompts; delete button in billing UI |
| `a65926b` | 2026-12-14 | Bump product version to 2.7.9 so the release tag matches the manifests |
| `014d991` | 2026-12-15 | Track adaptive launcher icons and bump version to 2.7.10 |
| `c7daba5` | 2026-12-15 | Site release pages: point to v2.7.10 and refresh checksums |
| `1f94f5f` | 2026-12-15 | Remove the hard-coded duckdns server address from apps, scripts, docs and workflows |
| `b833f7c` | 2026-12-15 | Bump product version to 2.7.11 for the release without the hard-coded server address |
| `6435190` | 2026-12-15 | Block the Doctor web UI in browsers; send them to the download page |
| `5ff70b4` | 2026-12-15 | Site release pages: point to v2.7.11 and refresh checksums |
| `c3c679a` | 2026-12-15 | Release workflow: use Node 24 versions of artifact and release actions |
| `a17cbfd` | 2026-12-15 | Bump product version to 2.7.12 for the release with updated workflow actions |
| `f2a5e9e` | 2026-12-15 | Add AI-era plan report and ignore local AI working copy |
| `bda31be` | 2026-12-15 | Bake live server URL (https://veltruvia.duckdns.org) into all apps and APK build script |
| `0030202` | 2026-12-16 | Keep doctor accounts safe during updates: safe VM updater, backup recovery script, and move desktop data out of the install folder |
| `e95fc4d` | 2026-12-16 | Make doctor appointment confirmation hit the right request and tell the patient |
| `467fcde` | 2026-12-16 | Open the patient profile when a doctor clicks a weekly appointment. |
| `b86176f` | 2026-12-16 | Restore patient and lab stores with the database, and back them up before updates |
| `4943c40` | 2026-12-16 | Rebuild patient and lab logins from synced records and include stores in backups |
| `93f2715` | 2026-12-16 | Keep newer live DB when recovery backup has fewer users |
| `ad98d21` | 2026-12-16 | Add script for fresh database with old data archived |
| `9da3da7` | 2026-12-16 | Fix 15 data-safety, login, sync and recovery problems |
| `fc193c2` | 2026-12-16 | Skip missing runtime files in update and recovery scripts |
| `6520cb5` | 2026-12-16 | Fix schedule save and desktop session restore |
| `436578e` | 2026-12-16 | Update lab mobile package lock after dependency install |
| `ad6f33f` | 2026-12-16 | Bump product version to 2.7.13 |
