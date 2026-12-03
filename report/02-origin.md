# Part 1 — Before VELTRUVIA: the HealthIO / OncoConnect years

## 1.1 Where it started

It started as a single HTML file. One page, one doctor's view, patient records sitting in `localStorage`. It worked, which was the problem — it looked like software. In reality the data lived in one browser on one laptop, the "passwords" were hashed in the browser, the audit trail was whatever the page remembered, and the storage ceiling was roughly five megabytes before the whole thing choked.

I called that first thing **HealthIO**. When it became real software with a server and a name that could go on a repository, it became **OncoConnect**: a neuro-oncology EMR, first for the doctor, then for the patient, then for the lab.

The v1 line on disk is tag `v1.0.0`, 31 August 2026, 61 commits starting 22 August 2026. The current v2 history starts fresh on 12 September 2026 — 206 commits on its own root. That is why the repository's commit count does not add up to 61 + 206: v1 is a separate root, kept as a tag, not an ancestor.

## 1.2 The decision that shaped everything

The first real decision was: move the data off the browser and onto a server, and make the server security-first rather than feature-first.

That gave me a table I still use when explaining the project to anyone:

| Concern | The prototype | The v1 backend |
|---|---|---|
| Cross-device | Same browser only | Any device, data on the server |
| PHI at rest | Plaintext JSON in the browser | AES-256-GCM, per-record IV + auth tag |
| Passwords | Hashed in the browser | PBKDF2-SHA512, 210,000 iterations |
| Sessions | None | httpOnly cookie + revocable server-side session row |
| Access control | None | RBAC with per-query ownership (`WHERE doctor_id = ?`) |
| Storage ceiling | ~5 MB | Disk-bound |
| Audit | What changed | Who, when, from what IP — append-only, encrypted |

Every one of those lines was covered by an end-to-end test (31 assertions) that booted the real server on a random port with a throwaway database. The most important assertion in that file was not about login or RBAC. It was the one that opened the raw SQLite file and confirmed that patient names and diagnoses do not appear in it in plaintext. That single test is the difference between a demo and a product.

## 1.3 The stack, exactly as it was

- Node 24 (`engines.node`), ESM, `"main": "electron/main.js"` — so even v1 already had an Electron entry point.
- Express 4, `better-sqlite3` if it compiled, automatic fallback to `node:sqlite` on Node 22+ so there was never a native build step.
- `@libsql/client` for Turso, so the same code ran on a free cloud SQLite with no disk.
- `jsonwebtoken` in an httpOnly `sameSite=lax` cookie, backed by a session table so logout was real.
- `helmet` with a strict CSP, `express-rate-limit` at 30 auth attempts / 15 min and 300 API calls / min, `zod` on every request body.
- `nodemailer` for mail, `web-push` for push, `@sentry/node` for errors.
- Hardhat + a `AuditTrail.sol` contract for audit anchoring.
- Capacitor config and an `android/` folder — the mobile shells existed from v1.
- `vercel.json`, `render.yaml`, `railway.json`, `Procfile`, `Dockerfile`, `Dockerfile.production` — five different ways to put it in the cloud, all in the same tree.

The crypto lived in one auditable file, `src/crypto.js`, on purpose:

- Passwords: PBKDF2-SHA512, 210k iterations, 16-byte random salt, `timingSafeEqual`.
- PHI: AES-256-GCM, a fresh 12-byte IV per record, blob format `v1.<iv>.<tag>.<ciphertext>`.
- Master key only from `PHI_ENCRYPTION_KEY` — never hard-coded, never in the repo.

And there was an explicit "what is plaintext on purpose" list: internal ids, MRNs and emails (they are login identifiers), timestamps, roles, foreign keys, due dates, priorities. Every clinical field — names, diagnoses, molecular results, lab values, symptom logs, messages — was encrypted. Writing that list down was the moment the project stopped being a vibe and started being a design.

## 1.4 What v1 could actually do

By the v1.0.0 tag the feature list had grown past what one person should reasonably ship in nine days:

- **Doctor app**: patients, appointments, schedule, clinical notes, chemo cycles, protocols, referrals, outcomes, prescriptions, clinical decision support, attachments, reports (PDF + print), billing, NCCN guidelines, HIPAA surface, FHIR R4 endpoints, audit trail, TOTP 2FA, adherence tracking.
- **Patient app**: symptom logs, appointments, messages, lab results, their own record, installable as a PWA on a phone.
- **Lab app**: task assignment, tech login, submission, results back to the doctor.
- **Admin**: user approval, deactivation, audit review.
- **Auth**: email OTP for doctor registration through Resend, then TOTP for doctors (setup / enable / login / disable), all dependency-free RFC 6238 so it works with Google Authenticator and Authy.
- **Sync**: a `kv_store`-backed per-key last-write-wins sync, with patient data scoped by MRN and credentials stripped server-side.
- **Blockchain**: `contracts/` with `AuditTrail.sol` (admin-only, chain-linked entries), 4 passing contract tests, deployable to localhost Hardhat (chainId 31337) or Sepolia.
- **Two PWAs**: doctor at `/` in blue, patient at `/patient.html` in green, separate manifests and service workers so they never collide, app shell cached, and — this mattered — PHI never cached, every `/api/*` request straight to the network with a valid session.

The offline story in that README is still the best description of the design: the UI reads from `localStorage` for instant offline reads, and `public/sync-client.js` mirrors every change to the server, debounced, encrypted, retrying when the connection comes back. Sign in anywhere and your data follows you; lose the network and the app still opens.

## 1.5 The part with the blockchain

The audit chain started as a file: append-only, encrypted, one chain all apps write to. Then I wanted something a buyer could verify without trusting me, so I added `AuditTrail.sol` and a Hardhat deploy.

That decision is the source of the single most serious issue in this entire report, and it took two months to surface. More on it in §7.4 — and in §16, where I list what is still open because of it.

At v1 the contract was local Hardhat only: `0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512`, chainId 31337, deployer `0xf39F…2266`. The Sepolia deployment came later, in v2, on 27 September 2026, at `0x601bfA130A709e55122234D046d57a6294aE9E7F`, funded with 0.1 SepoliaETH.

## 1.6 The cloud era — v1's hosting story

v1 was written to be hosted, and I meant all of it:

- **Vercel + Turso (the free path).** Data in Turso cloud SQLite so the host needs no disk; `vercel.json` routed everything through `api/index.js`; four env vars to set: `PHI_ENCRYPTION_KEY`, `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `JWT_SECRET`. PWAs install straight from the `*.vercel.app` URL.
- **Render (the blueprint path).** `render.yaml` runs the app on the free plan, auto-generates `JWT_SECRET`, and points at Turso. Later this exact blueprint is what created the orphan deployment that became risk S10.
- **Fly.io.** `fly launch`, a 1 GB volume, two secrets, `DB_PATH=/data/chemocure.db` — note the database file was still called `chemocure.db` even then, a leftover name I never renamed.
- **Railway.** Deploy from repo, same env vars, a volume where `DB_PATH` points.
- **Docker.** Two Dockerfiles, one plain, one "production".

The README was blunt about the trade-off, which I appreciate in hindsight: serverless means every instance rate-limits independently and there is no local file state. Fine when all state is in Turso. Not fine the moment you want encrypted local stores, backups, a WAL, or a lab machine on a clinic LAN.

That last sentence is the reason v2 exists as four desktop apps instead of a hosted SaaS.

## 1.7 Release day: v1.0.0

The GitHub release is still there: **"OncoConnect Pro v1.0.0 — Desktop Apps"**, published 31 August 2026, one asset — `OncoConnect-Pro-Windows.zip`, 317.6 MB.

One 317 MB zip. No installer, no portable build, no checksums file, no per-role apps, no signature, no release notes beyond the tag. Compare that with the 13 assets, checksums and per-role installers of 2.6.8-r1 and you can see exactly what the next three months were about: not features, distribution and trust.

## 1.8 What was wrong with v1

I'll list it plainly, because these are the reasons v2 looks so different:

1. **Hosted, therefore someone else's computer.** A clinic with no reliable internet, or a lab machine on a LAN, could not use it properly.
2. **No local data residency story.** Turso is fine technically; "your patients' data is in a cloud database" is a conversation most clinics do not want to have.
3. **Encryption depended on one env var surviving a dashboard.** Lose `PHI_ENCRYPTION_KEY`, lose every record. The README says this in capitals, which is honest but not a control.
4. **The UI was one page per role.** Powerful, but a single `index.html` carrying everything is not maintainable past a point.
5. **No packaging discipline.** One zip, no install path, no updates, no version provenance.
6. **Two databases in one product line.** `chemocure.db` legacy name, Turso, local SQLite, ephemeral mode — four storage modes is three too many.

v2 answered 1, 2, 4, 5 and 6 directly. Item 3 is still partly true in 2.7.0 — see §16.6.
