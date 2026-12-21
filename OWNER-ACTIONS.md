# Owner actions — how to close the items that code cannot close

This is the how-to for the "cannot be done by code" list. One section per item.
Each one says what it is, what you do, who does it, what it costs, and what
"closed" looks like as evidence.

Prices are typical, not quotes. Ask the vendor for today's price.

## Start here — do these five first

| When | Item | Why first |
|---|---|---|
| This week | Send the counsel email (§B1) | It is the only item with a legal clock: **2027-01-13** |
| This week | Apply to SignPath for a free certificate (§A4) | Free, and it removes "Unknown publisher" from every install |
| This week | Send the four BAA requests (§B2) | Each is one email; three of the four are purchases |
| This month | Deploy the current commit (§E1) | Otherwise the running app is older than the code and this report |
| This month | Book the pentest (§B3) | Lead time is 4–8 weeks, and nothing blocks it |

---

## A. Items you solve by buying a service

### A1. No WAF

**What it is.** A web application firewall (WAF) sits in front of the server and
blocks known attack patterns before they reach the app. Today only rate limits
and 2FA slow an attacker down.

**Do this.**
1. Pick one edge: Cloudflare in front of the host, or AWS CloudFront + AWS WAF.
2. Point the clinic hostname at the edge, keep the origin closed to the public.
3. Turn on the managed rule sets (OWASP core rules) in "block" mode, not "log".
4. Watch the block log for one week. Allow-list any false positive.
5. Write down the rule set version and the date in `DATA-GOVERNANCE.md`.

**Who.** You and the vendor's setup guide. No code change needed.

**Cost and time.** Cloudflare paid plan is about $20–25/month; a BAA needs a
higher plan, so ask for a quote. AWS WAF is metered, usually a few dollars a
month at this traffic. Setup: half a day.

**Closed when.** A test attack (for example `sqlmap` against a dummy path) is
blocked at the edge, and the block is in the log with a date.

### A2. The PHI key lives on the same host as the database

**What it is.** One stolen machine gives the attacker both the locked files and
the key that opens them. Key custody in a managed service (KMS = key management
service; HSM = a hardware box that holds keys) separates the two.

**Do this.**
1. Create a key in AWS KMS in the same region as the server.
2. Give the server's IAM role permission to decrypt with that key only.
3. Store the data key wrapped by the KMS key. The app already supports a key
   ring (`PHI_KEYS`), so this is a wrapper around the existing key, not a rewrite.
4. Run `scripts/reencrypt-phi.mjs` once so every record is under the new key.
5. Revoke the old key from the host's `.env` and restart.

**Who.** Whoever holds the AWS account. About one day of engineering after the
key exists.

**Cost and time.** AWS KMS is about $1 per key per month plus a few cents per
10,000 calls. Setup: 1–2 days.

**Closed when.** The host's `.env` no longer contains a usable PHI key, and the
app boots and decrypts a record with the KMS-wrapped key.

### A3. One machine, so a failure means hours of downtime

**What it is.** RPO 24 h means up to a day of data can be lost. RTO 4–8 h means
a crash costs most of a working day. A warm standby is a second copy that is
already running.

**Do this.**
1. Start with the cheap half: turn on automatic snapshots on the Lightsail
   instance, and copy them off the account (already done nightly for the DB).
2. Then add a second small instance in another zone. Copy the newest backup to
   it every hour.
3. Write a one-page switch-over note: change the DNS record to the standby,
   start the service, check `/health?deep=1`.
4. Practise the switch once, on a weekday, with the clinic told in advance.

**Who.** You. The runbook is `STANDBY-RUNBOOK.md`.

**Cost and time.** A second small instance is about $5–10/month plus snapshot
storage. Work: 1–2 days, then one practice run.

**Closed when.** A dated practice run shows the standby serving a login in under
the RTO you promise.

### A4. Unsigned Windows installers

**What it is.** Windows says "Unknown publisher" because the installer is signed
with a certificate the project made itself. A certificate from a real authority
fixes it.

**Do this.**
1. Apply to **SignPath Foundation** first. It is free for open-source projects
   and gives an EV-grade signature. The repo is public, so the project qualifies.
2. If that stalls, buy Certum open-source signing (about €25/year).
3. Put the certificate in the two GitHub secrets the pipeline already reads:
   `WINDOWS_PFX_BASE64` and `WINDOWS_PFX_PASSWORD`.
4. Tag the next release. The installers come out signed with no code change.
5. Re-run `SHA256SUMS.txt` and the update feeds, because the files change.

**Who.** You. Full steps: `CERT-PATH.md`.

**Cost and time.** Free (SignPath) to about $300/year. Review takes days.

**Closed when.** A fresh Windows machine installs the app and the publisher name
is VELTRUVIA, not "Unknown".

### A5. Interaction rules are a static list, not a live feed

**What it is.** 85 hand-written rules. Every answer says `live: false`, so "no
known interactions" means "not in our list", not "safe".

**Do this.**
1. Ask two or three licensed sources for a price: First Databank, Medi-Span,
   Lexicomp (via Wolters Kluwer), or RxNav plus a commercial overlay.
2. Ask each for: oncology coverage, update frequency, API format, price per
   clinic per year, and whether they permit use in a clinical decision tool.
3. Compare against the 85 rules you have. Buy only if the feed covers them.
4. Budget the integration: one adapter, one test set, one clinical review of the
   output wording.

**Who.** You for the contract; engineering for the adapter.

**Cost and time.** Licensed feeds are usually thousands of dollars a year. Ask
for a quote; do not sign before a clinician reads the sample output.

**Closed when.** Responses carry `live: true` and the licence reference, and a
clinician has signed off on ten sample answers.

---

## B. Items you solve with paper, lawyers and other people

### B1. The S8 breach decision — the only item with a deadline

**What it is.** 1,008 audit events were anchored to a public test chain and
carried 70 identifiers. The code is fixed; the chain cannot be edited. Someone
qualified must decide whether this is a reportable breach, and by when.

**Do this.**
1. Send `reports/drafts/counsel-cover-email.md` with
   `reports/S8-COUNSEL-BRIEF.md` attached. It is one page and asks two questions.
2. Get two answers in writing: **Decision A** (which discovery date holds) and
   **Decision B** (does a low-probability-of-compromise finding survive under
   HIPAA and India's DPDP Act).
3. If the answer is "reportable", use the notice template in
   `reports/S8-DISCLOSURE-PACK.md` and start the 60-day clock from the date
   counsel picks.
4. File the reply with the clinic's records and update `COMPLIANCE-CHAIN.md`.

**Who.** A healthcare/privacy lawyer. In India, one who knows the DPDP Act 2023.

**Cost and time.** A few hours of counsel time. Do it now: the deadline on the
earliest defensible discovery date is **2027-01-13**.

**Closed when.** A signed memo answers A and B, with a date.

### B2. No BAAs with the services that touch patient data

**What it is.** A BAA (business associate agreement) is the contract that makes a
vendor legally responsible for patient data. One of nine is signed: AWS, the one
that holds the database. Cloudflare, Sentry, Resend and Twilio are open. The
Gmail app-password path cannot be covered at all, so it must stay off.

**Do this.**
1. Send `reports/drafts/baa-request-email.md`, one per vendor. Ask for their
   standard BAA and the covered-service list.
2. Check the paper against the eight clauses in `BAA-TRACKER.md` §2. The ones
   people skip: subcontractor flow-down, breach notice in 60 days, and
   return-or-destroy at the end.
3. Sign, then record date, signatory and where the PDF is kept. **Do not commit
   the signed PDF** — it has names and signatures.
4. If a vendor will not sign: turn that service off for any instance with real
   data. Sentry off is free. Gmail off is free.
5. Update the row in `BAA-TRACKER.md` and `DATA-GOVERNANCE.md` the same day.

**Who.** The clinic operator signs; you send the requests.

**Cost and time.** Some BAAs come with a paid plan; ask. Emails: one hour.

**Closed when.** Every service that can see patient data has a signed BAA on
file, or is switched off.

### B3. No officer-signed risk analysis, no independent pentest

**What it is.** Two different things. A risk analysis is a document the clinic's
security officer signs. A pentest is a person trying to break in and writing down
what worked.

**Do this.**
1. For the analysis: use the signature page `reports/RISK-ANALYSIS-SIGN-OFF.md`
   with `RISK-REGISTER.md` and `HIPAA-CONTROLS.md` attached. Fill the clinic's
   details and have the named security officer sign and date it. Keep the signed
   copy in clinic records, not in the repo. Review it once a year and after any
   incident.
2. For the pentest: send `reports/drafts/pentest-rfq-email.md` to two or three
   firms. Scope is in `PENTEST-SCOPE.md`. Ask for a fixed price, a date, and a
   retest of fixed findings.
3. Give them the demo host, a test account per role, and the OpenAPI spec. No
   real patient data.
4. Put every finding in `RISK-REGISTER.md` with an owner and a date, fix, then
   book the retest.

**Who.** Clinic officer for the signature; a security firm for the test.

**Cost and time.** Pentest for this scope is typically a few thousand dollars;
ask three firms. Lead time 4–8 weeks.

**Closed when.** A signed analysis exists, and a pentest report exists with a
clean or explained retest.

### B4. EU/GDPR is out of scope

**Status 2026-12-21: decided — out of scope for now** (`docs/SCOPE-DECISIONS.md` D4).
Reopen only if the business chooses to serve EU clinics.

**What it is.** There is no DPIA (data protection impact assessment) and no EU
subprocessor review, so no EU clinic can be served lawfully yet.

**Do this.**
1. Decide whether the business wants EU clinics. If not, say so in writing and
   stop here — this stays a known limit, not a defect.
2. If yes: write a DPIA using the data-flow map in `DATA-FLOW.md`, list every
   subprocessor with its location, and add standard contractual clauses to each
   contract.
3. Name an EU representative if the law requires one.

**Who.** A data protection lawyer, with you supplying the technical facts.

**Cost and time.** Weeks, not days. Legal fees.

**Closed when.** A DPIA is signed and every subprocessor is listed with a lawful
transfer basis.

---

## C. Items a clinician or pharmacist must write

### C1. Dose ranges exist for only about ten drugs

**What it is.** For every other drug the dosing engine returns nothing, so it is
silent. Silence looks like safety. It is not.

**Do this.**
1. Run `npm run clinical:export`. It writes `contracts/dose-ranges-pharmacist.csv`
   (201 drugs, 29 already checked, 175 not checked). Send it to the pharmacist.
2. Ask the pharmacist to fill the `FILL_*` columns. Source is required per row.
3. Put the filled CSV back in `contracts/`, then run `npm run clinical:import-dose`.
   Bad rows stop the import; nothing is written.
4. Restart the server. Each imported drug answers with a checked range.
   Have the pharmacist spot-check ten entries in the running app, and sign.

**Who.** A hospital or oncology pharmacist. Not engineering.

**Cost and time.** A few days of pharmacist time. Do it in batches by drug class.

**Closed when.** Every drug on the clinic's list has a range with a cited source
and a pharmacist's signature.

### C2. 31 supportive-care entries have no text

**What it is.** 201 entries; 170 have monitoring and contraindication text. The
suite refuses to drop below 80%. The 31 are visible gaps, not hidden ones.

**Do this.**
1. Run `npm run clinical:export`. It writes `contracts/supportive-care-blank.csv`
   (the 31 entries with blank columns). Send it to the clinician.
2. The clinician fills `monitoring_TEXT_TO_FILL`, `contraindications_TEXT_TO_FILL`,
   `author`, `date_YYYY-MM-DD` and `source_guideline_and_date`.
3. Enter the text in `VELTRUVIA Server/resources/app/src/db/drug-database.js`
   as `monitoring: [...]` and `contraindications: [...]` on each drug.
4. Raise the test floor from 80% to 100% in the same change.

**Who.** An oncology clinician.

**Cost and time.** A few hours per batch of ten.

**Closed when.** All 201 have text with an author, and the suite enforces 100%.

### C3. Dosing needs mg/m² and BSA, and some fields are free text

**What it is.** The engine wants a body surface area to turn mg/m² into a dose.
Some inputs accept free text, which cannot be checked.

**Do this.**
1. A clinician signs off a design: height, weight, BSA formula (Mosteller is the
   usual choice), and what the app does when a value is missing.
2. Engineering replaces free-text fields with numbers plus units, and adds a BSA
   calculator that refuses to guess.
3. Test against ten known patients with hand-checked doses.

**Who.** Clinician signs; engineering builds.

**Closed when.** A signed design note exists, and ten worked examples match the
pharmacist's hand calculation.

### C4. The decision support can be over-trusted

**What it is.** The software says "advisory", but nothing stops a clinic from
treating it as the final word.

**Draft ready:** `reports/CDS-USE-POLICY.md` — a one-page policy for the clinic
medical director to sign.

**Do this.**
1. Write a one-page use policy: the CDS is a check, not a prescription; a
   clinician signs every order; when the tool is silent, look it up.
2. Add it to staff induction and to the yearly training record.
3. Put the sentence on the dosing screen itself, next to the output.

**Who.** Clinic medical director. The screen text is a small code change.

**Closed when.** The policy is signed by the clinic and the training record names
who was trained and when.

---

## D. Items that need a real device and a real clinic

### D1. Nothing has ever been installed

**What it is.** No installer has been run, no APK installed, no auto-update
watched. The code is reviewed, not proven.

**Do this.**
1. Use one clean Windows PC. Download the installer from the release page.
2. Install, launch, log in, open a patient, save a note, and check the version
   string matches the release tag.
3. Install the next release over it and confirm the update prompt appears and
   the version changes.
4. On one Android tablet: install the Patient APK from the site, allow
   notifications, book an appointment for two hours ahead, lock the tablet, and
   confirm the alarm fires.
5. Write each step, with the date and the result, into `RELEASE-CHECKLIST.md`.

**Who.** You, with a Windows PC and an Android tablet.

**Cost and time.** About $150 for a used tablet if none is at hand. Half a day.

**Visual checks.** For a repeatable check instead of only your eyes:
`npm i -D @playwright/test` then `npx playwright install chromium`. Start the
demo server, then run `BASE_URL=http://127.0.0.1:3000 npm run test:visual`.
The first run needs `-- --update-snapshots`; review the images it records in
`e2e/visual.spec.mjs-snapshots/` before you accept them as the baseline.

**Closed when.** A dated record exists for install, update and alarm on real
hardware, including anything that failed.

### D2. The inventory was read from source, not by clicking

**What it is.** Counts and routes are checked. Some advertised flows have never
been walked end to end.

**Do this.**
1. Make a list of the flows the sales page claims.
2. Click each one once, as the role that uses it, on the deployed build.
3. Record pass or fail per flow, with a screenshot for the failures.
4. Fix or de-advertise each failure.

**Who.** You, or a tester for a day.

**Closed when.** Every advertised flow has a dated pass.

### D3. The product has never been used by a real clinic

**What it is.** The largest untested claim in the report. Demo data proves the
software runs; it does not prove the workflow fits a clinic.

**Do this.**
1. Pick one clinic with a named sponsor and a named clinical lead.
2. Agree scope in writing: 2–4 weeks, up to 10 patients, skeleton or limited
   data first, stop criteria, and who is on call.
3. Follow `PILOT-PREP.md`. Its §2 checklist is the gate; its §5 is the weekly
   plan; its §6 is what to measure.
4. Hold a review at the end and write down what broke. That list is the next
   release.

**Who.** You plus the clinic.

**Cost and time.** Weeks of calendar time. Money depends on the clinic; a
supervised pilot is usually free for them.

**Closed when.** A signed pilot report exists, with the defects it found.

---

## E. Items a deploy decision or a server change closes

### E1. The deployed build is older than the repo

**What it is.** The newest client fixes are committed but not deployed, so the
running screens and this report disagree.

**Do this.**
1. Run the checks: `node check.mjs` and `npm test`.
2. Deploy the current commit the way production is deployed (systemd + checkout).
3. Run the smoke test: `e2e/pilot-smoke.spec.mjs` against the live host.
4. Read `/health?deep=1` and the version stamp, and compare with the tag.
5. Record the commit hash in `deployment.json` notes.

**Who.** You, with server access.

**Cost and time.** An hour, plus the smoke run.

**Closed when.** The live version stamp equals the commit, and the smoke run is
green with a date.

### E2. Production runs systemd, not the container in the repo

**Status 2026-12-21: closed — Option A taken** (`docs/SCOPE-DECISIONS.md` D2).
Production is systemd + git checkout on Lightsail. `Dockerfile` and
`docker-compose.yml` are now labelled development-only in `README.md`,
`DEPLOY.md` and in the files themselves.

**What it is.** The repo ships a Dockerfile and compose file that production does
not use. Two stories, one of them unverified.

**Do this.** Choose one, then make it true:
- **Option A, keep systemd:** delete the container files, or label them
  "development only" in `README.md` and `DEPLOY.md`. An hour.
- **Option B, use the container:** on a host with Docker, run
  `bash scripts/verify-docker.sh --build --run`. It checks the compose file,
  builds the image, starts it on port 3999 and probes `/health`. Then run the
  smoke test against it and switch production to the image (keep the systemd
  unit as a fallback for one week). One to two days.

**Who.** You.

**Closed when.** One deployment path is documented, and the other is either gone
or marked as not for production.

### E3. A failed deploy can brick the service

**What it is.** If a new version will not start, the only way back is restoring
a backup. That is slow and loses data written since.

**Do this.**
1. Deploy to a second directory (or image tag), start it on a spare port, run the
   smoke test there.
2. Only then flip the proxy or the systemd target to the new one.
3. Keep the previous directory for one week. Rolling back is a flip, not a
   restore.
4. Write the two commands into `RELEASE-CHECKLIST.md`.

**Who.** You.

**Cost and time.** A day of setup; a second small instance if you want it fully
separate (about $5–10/month).

**Closed when.** You have rolled back a bad release by flipping back, and it took
minutes.

### E4. Data loss is reduced, not removed

**What it is.** Backups exist and a restore has worked once. A drill that never
runs is a hope.

**Do this.**
1. Add a monthly cron job that restores the newest backup to a scratch directory,
   boots it on a spare port, logs in, reads one patient, and writes a dated line
   to a log file.
2. Have the log watched by the same alert path as the backup freshness guard.
3. Once a quarter, do it by hand and check the log line against what you saw.

**Who.** You. The restore recipe is in `PILOT-PREP.md` §2.

**Cost and time.** Free. Half a day to automate.

**Closed when.** Twelve dated green drill lines in a row.

### E5. Certificate renewal and DNS are two moving parts

**What it is.** The TLS certificate renews one way and the DuckDNS name resolves
another. Two things to remember, two things to break.

**Do this.**
1. Move DNS to a provider with an API (Cloudflare is the usual choice) and keep
   the name.
2. Use one tool for certificates, with automatic renewal: Caddy already does
   this, or `certbot` with a renew hook that reloads the service.
3. Add a check that warns 14 days before expiry, and one that warns when the
   name stops resolving to the right address.
4. Test the renewal by forcing it once.

**Who.** You.

**Cost and time.** An afternoon, plus the domain cost.

**Closed when.** A forced renewal works without a manual step, and the warning
fired once in a test.

---

## F. Engineering work that needs a decision or a dedicated pass

### F1. 2,152 inline styles block a stricter CSP

**What it is.** The page policy still allows inline styles, which is the only
Medium finding a scanner reports. The fix is a large mechanical rewrite.

**Do this.**
1. Read `docs/CSP-STYLE-MIGRATION.md`. The plan and the scanner already exist.
2. Run `npm run audit:styles` to get the current count.
3. Do it in one dedicated pass, file by file, with a codemod for the static
   attributes. Leave dynamic ones for a second pass with CSS variables.
4. Move the 11 style blocks to CSS files.
5. Only then remove `'unsafe-inline'` from `src/app.js` and the Electron CSP, and
   re-run `npm run pentest:http` to confirm the Medium is gone.
6. Look at every page in both themes before and after. There is no visual test
   suite, so your eyes are the test.

**Who.** Engineering, one dedicated batch. Not a side change.

**Cost and time.** Several days, mostly review.

**Closed when.** The audit reports zero inline attributes and zero style blocks,
and the scanner no longer flags the CSP.

### F2. Four bundles and 15 copies of every config

**What it is.** One canonical bundle is copied into three clients. Every edit is
copied, and a drift gate fails the build when a copy differs.

**Do this.**
1. Decide the shape: keep the copies but generate them, or load one shared bundle
   at build time.
2. Write a script that builds the three mirrors from the canonical one, and make
   `npm run guard` call it instead of only checking.
3. Keep the drift gate. It is what makes the generated copies trustworthy.

**Who.** Engineering, half a day to a day.

**Closed when.** No human copies a file by hand, and the drift gate still passes.

### F3. The four desktop apps are not containerised

**Status 2026-12-21: decided — not needed** (`docs/SCOPE-DECISIONS.md` D6).
Electron apps stay as installers.

**What it is.** Only the server has a container file. The Electron apps ship as
installers. This matters only if you want to run the clients centrally.

**Do this.** Decide whether you need it. If not, write that decision in
`docs/ADR-001-tenancy.md` as a known limit and stop. If yes, it is a packaging
project, not a config change: one image per client with a virtual display, then
a browser-based equivalent is usually the cheaper answer.

**Closed when.** Either a decision note exists, or one client runs in a container
with a dated test.

### F4. Five features exist only as API endpoints

**Status 2026-12-21: decisions taken** (`docs/SCOPE-DECISIONS.md` D3).
Breach register, HIPAA admin and the 837P export have screens. DICOM STOW and
the FHIR allergy import stay API-only and are labelled so in `public/docs.html`.
The text below remains the general how-to.

**What it is.** The breach register, HIPAA role and retention admin, DICOM STOW,
837P export and the FHIR allergy write work when called, but have no screen.

**Do this.** For each one, choose: build a screen, or stop advertising it.
1. Breach register and HIPAA admin: these are the two a reviewer will ask to see.
   Build those screens first.
2. DICOM STOW, 837P, FHIR write: these are integration points. Document them as
   API-only in `docs.html` and leave the screens out.

**Cost and time.** A screen each is a day or two.

**Closed when.** Each surface is either visible in the app or labelled API-only
in the docs.

### F5. 58 environment variables

**What it is.** A wide settings surface. A typo in one is silent.

**Do this.**
1. Write a boot-time check: required variables present, known names only, and a
   clear error that names the bad one.
2. Give every optional variable a default, and log the non-default ones once at
   startup.
3. Keep a single `.env.example` in step with the check.

**Cost and time.** Half a day.

**Closed when.** The server refuses to start on a bad config with a message that
names the variable, and a test covers it.

### F6. One clinic per install, by design

**What it is.** There is no tenant column anywhere. That is a decision, not a
bug: `docs/ADR-001-tenancy.md` records why. Changing it is a large build, not a
setting.

**Do this.** Keep one install per clinic until there is a business reason
otherwise. If that changes, treat it as v3.0: per-tenant keys, per-tenant
storage, a tenant boundary in every query, and a migration plan. Budget months,
not weeks.

**Closed when.** Either the ADR stands and hosting is one instance per clinic, or
a new ADR supersedes it with a migration plan.

---

## G. What is already closed

- **Share-link expiry re-probe — done.** `tests/share-expiry.test.mjs` moves a
  stored expiry into the past and asks for the same URL: it answers 410. The
  test is repeatable, so this stays proven instead of remembered.
- Revocation, re-sharing and image deletion killing a link: covered by
  `tests/images.api.test.mjs`.
- The three audit-chain endpoints: served, and checked against a running server.
- Password hashing on patient and lab accounts: argon2id, with old hashes
  upgraded at login.
- Cross-Origin-Embedder-Policy: now sent on every response.
- Tablet appointment reminders: same-day bookings now get an alarm, and the alarm
  list re-arms when the app returns to the foreground.

*Owner: VELTRUVIA operations. Related: `COMPLIANCE-CHAIN.md`, `BAA-TRACKER.md`,
`CERT-PATH.md`, `PENTEST-SCOPE.md`, `PILOT-PREP.md`,
`docs/CSP-STYLE-MIGRATION.md`, `STANDBY-RUNBOOK.md`, `RISK-REGISTER.md`.*
