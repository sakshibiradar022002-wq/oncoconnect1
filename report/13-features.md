# Appendix D — Every app and what it actually contains

An inventory built from the source and the docs rather than from memory, at product version **2.7.13.** The Server bundle is canonical and is mirrored into the three clients, so a feature described here exists in four byte-identical bundles unless it is web-only.

This is a source-and-docs inventory: the running apps were not clicked through. A few capabilities exist only as mounted API surface rather than a visible screen — the breach-incident register, HIPAA role and retention admin, DICOM STOW and 837P export, and the FHIR AllergyIntolerance write. The live VM runs 2.7.13; the GitHub release for 2.7.13 was not confirmed at the time of writing.

## D.1 The system at a glance

| Piece | What it is | Runs on |
|---|---|---|
| **VELTRUVIA Server** | Express + SQLite backend, sync service, tray status window. From 2.7.5 the same backend is embedded in Doctor, so a clinic installs one program, not two | Windows exe / Linux host / Docker |
| **VELTRUVIA Doctor** | The full EMR console (biggest app) | Windows desktop, also served at `/` |
| **VELTRUVIA Patient** | Symptom tracker + care portal | Windows, Android APK, web `/patient.html` |
| **VELTRUVIA Lab** | Lab order/result portal | Windows, Android APK, web `/lab.html` |
| **Admin console** | Accounts, roles, audit, backups | Web `/admin.html` |
| **Chain Verifier** | Audit-ledger + installer checksum verification | Web `/verify.html` |
| **Docs / Download / Chain explorer** | Documentation, installers, ledger view | Web `/docs.html`, `/download.html`, `/blockchain.html` |
| **Mobile shells** | Capacitor wrappers around Patient and Lab web UI | `mobile/patient`, `mobile/lab` → `com.veltruvia.patient`, `com.veltruvia.lab` |

---

## D.2 VELTRUVIA Server (backend — everything else sits on this)

### Data and crypto

- SQLite (sql.js) database with WAL, atomic snapshot writes (temp file → validate → rename, so a killed process cannot zero the DB), boot-time integrity check that quarantines a corrupt file and auto-restores the newest valid backup.
- PHI columns and the `*-store.enc.json` stores encrypted with AES-256-GCM; passwords PBKDF2-SHA512, 210,000 iterations, per-user salt.
- Automated snapshots every 6 h by default (30 kept), plus a restore point on every healthy boot.

### Security and access control

- Roles: `admin`, `doctor`, `specialist`, `lab`, `patient`/`kv-patient`, `kv-lab` — re-checked server-side on every request (`requireRole`), never merely hidden in the UI.
- httpOnly signed session cookie, server-side revocation on logout and password change; idle timeout 30 min plus a 12 h absolute cap for browsers, 7-day sliding for "stay signed in" clients.
- Optional TOTP 2FA (forceable for privileged roles), e-mail 6-digit OTP for doctor signup and reset, persistent brute-force lockout on `login_attempts`, rate limiters on auth/API/store routes, CSRF Origin check, Helmet CSP/HSTS, `trust proxy` for Caddy.
- Admin approval gate for new doctors (`REQUIRE_DOCTOR_APPROVAL`), admin self-protection, `password_hash` never returned in listings.

### Sync and offline

- `/api/sync` keyspace sync for doctors, `/api/sync/patient`, `/api/sync/lab` scoped per role; merge by record id and timestamp, 500 keys and 200-character key caps, 8 MB JSON body.
- Offline queue in the clients (`vlt_offline_sync_queue`) so a clinic with no link keeps working and pushes later.

### Clinical and records API (routers mounted in `src/app.js`)

Twenty-nine route files, 29 `/api` mounts and 235 handlers: `auth`, `email-otp` (`/api/auth/otp`), `sync`, `schedule`, `rx` (prescriptions), `cds` (interactions/allergy/dosage), `features` (notes, chemo, protocols, referrals, documents, adherence, outcomes, export/erase), `clinical` (scoring), `tb` (tumour board), `care` (care-ops), `ops` (admin ops), `interop` (DICOM STOW, 837P), `telehealth`, `fhir`, `hl7`, `eprescribe`, `hipaa`, `breach`, `x` (attachments, trends, lab reference ranges), `images`, `admin` (core plus dashboard), `team`, `push`, `email`, `billing`/`nccn`/`reports`, `docs` (OpenAPI).

### Interop and compliance

- FHIR R4 reads: Patient, Condition, MedicationRequest, Observation, AllergyIntolerance (GET + POST), Bundle, `/metadata`.
- HL7 v2 intake (`/hl7/receive`, batch, patient and lab-result queries, message generation) with an optional MLLP TCP listener; DICOM STOW-RS endpoint; X12 837P claim export.
- HIPAA tooling: consent capture/revoke/check, PHI access log per MRN, break-glass access, role definitions, retention records, breach-incident register with risk assessment.
- Tamper-evident audit trail: hash-chained `audit_log`, plus a local append-only `chain.json` written by `src/blockchain/index.js` with a guard that rejects non-hash payloads. Outbound Sepolia anchoring was retired, so the chain is file-backed (`network: veltruvia-local-file`, `chainId: local`). Chain state is served by `/api/blockchain/status|blocks|verify` (metadata and hashes only — a block's `data` is never returned) and summarised in `/health` (`auditChain: valid | gap | invalid`). Before this build those three routes answered 404; see D.9.

### Ops

- `/health`, `/health?deep=1` (database round trip), `/api/health`, `/api/metrics`, `/api/docs` plus OpenAPI JSON.
- Tray app with status and start/stop, auto-update via electron-updater, background DB backup, and a watchdog that retries a failed API load and self-heals a corrupt DB.

---

## D.3 VELTRUVIA Doctor (clinical console)

**Navigation:** Dashboard · Patients · Appointments · Availability · Video Calls · Messages · Labs · Imaging · Billing · Reports · Settings · Audit Trail · Ctrl-K patient search · storage meter.

### Patient record (`openRecord`, tabbed)

- Demographics plus auto-calculated clinical values: age, BMI, BP, SpO₂, temperature, GCS, eGFR, BSA, HR, EQD2 dose.
- Diagnosis with ICD lookup and filtering, comorbidity badge, allergies (add/remove, with a drug-allergy warning at prescribing time).
- Clinical notes with templates, create/edit/**sign**, MDT notes; chemo protocol entries with load/advance/status; referrals; document upload/download/delete; outcomes; timelines.
- Vitals and lab trends with sparklines; lab result entry, lab test catalogue, lab request creation and a request queue.
- Imaging reports and an imaging gallery (upload, view, share links with token).
- Caregiver access grants and revocation; data export (`exportAllData`), backup import, patient deletion.
- Password: generate a new one, request a patient change by OTP, pending request list.
- FHIR export and send to server.

### Prescribing and decision support

- Prescription creation, server-backed Rx list, live allergy check, drug-interaction banner, dosage calculator (`calcDrugDose`, BSA and renal), drug info lookup, interaction/allergy/dosage checks (`/cds/*`), Rx-TOTP (EPCS-style two-factor at signing), adherence cards and a RECIST timeline.

### Clinical scoring and governance

- RECIST, TNM, WHO 2021 grading, MMSE trend, DSS baseline and metrics.
- Co-signature workflow (request / pending / sign / decline), alert rules with evaluate and acknowledge.
- Tumor board: sessions, cases, decisions; attendance and queue for video.

### Scheduling and communication

- Appointment calendar (day/week), create/reschedule/status change, availability editor with slot preview, `.ics` feed, slot booking.
- In-app messaging with unread badges, reminders, broadcast e-mail (EmailJS config plus test), web-push subscription.
- Telehealth: room creation/join/end, mute and camera toggles, waiting-room queue (join/admit), WebRTC signalling (`/ws/telehealth`), TURN/STUN config.

### Money, analytics, reporting

- Billing: invoices (create/list/update), insurance per patient, claims (create/list/update, 837P export), payments, stats, ICD-10 and CPT lookup, patient-level billing tab, printable invoice.
- Reports: financial, operational, quality, panel-health, cancer-registry, NCCN guidelines tab, biomarker entry, CDS panel.
- Printing and exports: patient summary PDF, prescriptions, day sheet, latest invoice and Rx, letterhead (a synced setting), QR codes.

### System

- Settings panel: custom roles, lab reference ranges, 2FA enrolment, e-mail and broadcast config, storage info, data export/import/clear.
- Audit trail panel with filtered entries and CSV export.

---

## D.4 VELTRUVIA Patient

**Screens:** Symptoms · Treatment · Book · Rx · Messages · Profile.

- **Symptom tracker**: 9 scored domains (cognition, seizures, vision/balance, headache, fatigue, nausea/vomiting, appetite, sleep, mood) with quick-select symptom chips, plus daily vitals (temperature, BP, weight, meds taken, notes); monthly calendar, day-detail view, log history and trends.
- **FACT-Br** quality-of-life survey (0–4 per statement, past 7 days).
- **Treatment plan** and **visits** views pushed from the doctor.
- **Appointments**: available-slot booking by date with type and notes, "My appointments", cancel, and separate appointment requests (follow-up, MRI review, lab review, treatment planning, emergency, teleconsult).
- **Appointment reminders on a tablet**: the Android app is the tablet app. It has no Web Push, so the server's hourly reminder scan cannot reach it; instead the app schedules its own OS alarm one day before each upcoming appointment (LocalNotifications, ids 2000+). Alarms are re-armed every time the app opens, returns to the foreground, or reminders are switched on. An appointment booked less than a day ahead now fires two hours before (ten minutes before, if it is sooner than that) instead of getting no alarm; before this change it was skipped. The fixes are in 2.7.13 and the APK manifest now declares `SCHEDULE_EXACT_ALARM` and `USE_EXACT_ALARM`. Not verified on a real tablet — no APK has been installed. See §8.6.1 for what is still missing.
- **Prescriptions**: list, self-reported meds, adherence check-off with dose-time reminders (native scheduled notifications on Android), refill requests.
- **Messages** to the care team.
- **Video call**: join room, waiting room, mute/camera/end.
- **Profile**: read-only record view, export my data, push-notification subscription, password-change approval via a 6-digit OTP from the doctor, forgot-password recovery, light/dark theme, "stay signed in".

---

## D.5 VELTRUVIA Lab

**Screens:** Dashboard · Tasks · Upload · History · Settings.

- Dashboard tiles: pending / completed / urgent / patients, date, HL7 **instrument feed status** (MLLP listener check), recent activity.
- **Tasks**: doctor-assigned tests with search, task detail sheet, start upload.
- **Results upload**: single result entry, abnormality classification, attachments; **batch CSV** upload (`MRN, Test Name, Date, Results, Notes`) with preview before submit.
- **History**: past submissions, searchable, result detail view.
- **Settings**: lab profile and preferences, theme.
- Login by clinic-issued lab username and password, scoped to its own `labId`.

---

## D.6 Web surfaces

- **`/` (Doctor web portal)** — since 2.7.11, a browser request is redirected to `download.html`; the Doctor console is a desktop app. The desktop build still has login/register, RBAC, sessions, retention, break-glass, 2FA coverage, lab reference ranges and FHIR server panels.
- **`/admin.html`** — metrics dashboard (users, active users, sessions, audit events over 7 days, logins in 24 h, uptime), 30-day activity chart, top actions, system health, storage; first-run setup status and patient CSV import; backup list with "verify newest backup"; account approve/deactivate; audit search and CSV export.
- **`/verify.html`** — local SHA-256 checksum verification of downloaded installers (the file is never uploaded, nothing leaves the browser) and a ledger verifier. Both halves work in this build: the ledger side reads `/api/blockchain/blocks` and `/status` and re-checks every inter-block link in the browser.
- **`/blockchain.html`** — chain explorer view; its `/api/blockchain/{status,verify}` calls are served in this build, so the badge, entry count and hash lookup return real data.
- **`/docs.html`** — apps and roles, sign-in model, sync model, the complete mounted API table, deployment, download verification.
- **`/download.html`** — per-role installers: Doctor + Server (.exe/.zip), Patient (Windows and Android), Lab (.exe/.zip and Android), checksums.
- **`site/`** — the standalone marketing site (`index`, `install`, `android`, `changelog`, `verify`, 404, checksum JSON, Cloudflare `_worker.js`).

---

## D.7 Mobile apps

Capacitor Android shells for **Patient** (`com.veltruvia.patient`) and **Lab** (`com.veltruvia.lab`). They load the same web portal, talk to the server over HTTPS with a bearer token, bake in an API base at build time (since 2.7.12 the default is the live server), and expose a ⚙ button to change the server address. Release APKs are signed with the project keystore.

---

## D.8 Cross-cutting features

- **Cloud-first connection** (current code): explicit `VELTRUVIA_SERVER_URL` → saved `config/server-config.json` → cloud probe → LAN scan → embedded backend (Doctor only) → thin client. Since 2.7.12 the installed apps default to the live server on first launch.
- **Secure local store** (AES-GCM in the renderer) mirroring every `cc_*` write to `/api/sync`, with an offline queue.
- **Audit chain forwarding** from desktop clients (metadata and hashes only) into the server chain.
- **E-mail/OTP, web-push, QR pairing** for phone↔desktop pairing.
- **Auto-update**: a silent check every 6 hours, a background download, install on quit, and one feed per app. Since 2.7.6 every release uploads all four feeds and the rewrite step matches the dashed filename electron-builder actually emits — before that, installs had nothing to read.
- **Same-origin downloads** (`/dl`): release files stream through the server with a fallback to the previous tag, so a blocked cross-origin navigation cannot turn a download button into a dead click. NSIS + portable zip + macOS dmg targets per app.
- **Support scripts**: migrate local→cloud, offsite backup with a freshness guard, restore drill and rehearsal, seed imaging, anomaly detection and alerting, load test, accessibility and contrast audits, pentest scripts, bundle guard and verify.

---

## D.9 What is in the code but not reachable

Each claim above was re-checked against the 2.7.5 source and a running server on 2026-12-06; the delivery items in D.8 were checked against the 2.7.7 tree on 2026-12-11 and the 2.7.13 tree on 2026-12-16. The inventory is corrected where it disagreed; this section keeps the discrepancies on the record.

- **The audit chain had no HTTP endpoint — fixed in the working tree.** `src/app.js` used to mount twenty-eight `/api` routers and none of them was a blockchain router, so `/api/blockchain/{status,blocks,verify}` returned `404 {"error":"Endpoint not found"}`. `src/routes/blockchain.js` now mounts on `/api/blockchain` with its own rate limit and returns metadata and hashes only; a block's `data` (action, actor, target) is never sent. Checked against a running server on 2026-12-11: status 200, blocks 200, verify `true` for a real hash and 400 for a bad one. The paragraph below records what the source used to do. `src/blockchain/index.js` exposes `recordAudit`, `verifyRecord`, `snapshot` and `getStats` only — no `verify`. The desktop shims do define `/api/blockchain/stats` and `/api/blockchain/verify` (`electron/main-doctor.js:111,116`, `main-lab.js:106`), but those checks sit after the generic `if (pathname.startsWith('/api/'))` pass-through in `serveStatic`, so Express answers first and the handlers never run. Live result: `/api/blockchain/blocks`, `/status` and `/verify` all return `404 {"error":"Endpoint not found"}`. Chain health is therefore visible only in `/health` (`auditChain: valid | gap | invalid`, `auditEntryCount`).
- **The chain is not anchored to a public network.** Sepolia anchoring was retired; the chain is a local `chain.json` (`network: veltruvia-local-file`, `chainId: local`). The hash-only guard is real and still enforced.
- **Two ledger screens depended on the missing endpoint — now served.** `/verify.html` and `/blockchain.html` both fetch `/api/blockchain/*`; both can render a chain in this build. Neither page was viewed in a browser after the router landed.
- **Router inventory.** The earlier draft of D.2 listed 23 names and omitted `clinical`, `tb`, `care` and `ops`, while including `blockchain`, which was not mounted. At 2.7.13 that is 29 route files over 29 mounts and 235 handlers; `blockchain.js` is one of them.
- **The update path is reviewed, not observed.** No Windows machine or phone was available here, so no installed app was seen taking an update. The feeds exist on the release and the code path is checked; that is weaker than watching it happen, and it is written down as weaker.
