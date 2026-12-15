# VELTRUVIA — Rebuild Plan

**Prepared:** 2026-12-01 · **Baseline:** `main` @ `d9be77a`, v2.7.1
**Approach:** strangler. The new system grows beside the old one behind the same
URLs; the old one is retired route group by route group. No big-bang rewrite.

## What is actually there (measured, not remembered)

| Fact | Number | Where |
|---|---|---|
| Server source | ~16,400 lines | `VELTRUVIA Server/resources/app/src` |
| Route files | 24 | `src/routes/` |
| Tables | 13 in `schema.sql`, more created by `migrations.sql` (613 lines) | `src/db/` |
| Ad-hoc column adds | 8 `try { ALTER TABLE } catch {}` blocks | `src/db/index.js:30-42` |
| Bundles shipped | 4, byte-identical (`md5` of `src/crypto.js` matches in all four) | kept in step by `sync-bundles.mjs` |
| Tests on the password-change flow | **0** | no file in `tests/` mentions it |

Two corrections to what I said verbally, because the plan has to be right:
the ad-hoc schema changes are **8**, not "forty" — but `migrations.sql` is
re-executed on every boot inside a `try` whose failure is only `console.warn`ed,
so a failed migration boots a server that looks healthy and is not. The count
was never the problem; the silence is.

---

## Phase 0 — Stop the bleeding (this week, no rewrite)

### P0.1 The plaintext patient password

`POST /api/sync/password-change-request` generates a password, stores the
**hash** in `new_pass` and the **plaintext** in `new_pass_plain`
(`src/routes/sync.js:714`). The patient approves with an OTP, then the doctor
calls `/password-change-retrieve`, which returns the plaintext once and nulls the
column (`sync.js:828-838`). The plaintext therefore lives in the DB — and in
every backup — for up to the request's 30-minute lifetime, and indefinitely for
any request never retrieved.

**Step 1 (today, ~5 lines):** encrypt it. Store `encryptPHI(newPass)` in
`new_pass_plain` and `decryptPHI` on retrieve. Behaviour identical, doctor
workflow unchanged, plaintext gone from the database and from every backup taken
after the change. Old rows: null them out, since they expire in 30 minutes.

**Step 2 (this week):** delete the design, not just the plaintext. Nobody should
ever hold another person's password. On OTP approval, issue a single-use reset
token (`reset_token_hash`, 30 min, one use) and let the patient set their own
password in the app. Then drop `new_pass` and `new_pass_plain` entirely.

**Step 3:** tests. There are none on this flow, which is why it survived. Cover:
request → OTP → approve → token → set password, plus expired request, reused
token, wrong OTP, and a doctor trying to read another doctor's request.

**Ships:** no plaintext password in the DB; the reset flow covered by tests.

### P0.2 Make silent migration failure loud

Until Phase 2 lands, change the `console.warn` in `initSchema()` to a hard
failure unless `ALLOW_MIGRATION_ERRORS=1`. A server that boots on a half-applied
schema is worse than one that refuses to boot.

---

## Phase 1 — One copy of the code

**Ships:** one server package, three thin clients. This is the single biggest
reduction in maintenance surface available.

1. Freeze the bundles: `guard-canonical.mjs --all` runs in CI on every PR and
   fails if the four copies differ (it already exists — make it a gate).
2. Extract `server/` as the only home of `src/`. `VELTRUVIA Server`,
   `Doctor`, `Patient`, `Lab` keep `electron/`, `public/` and `package.json`
   and lose `src/` entirely.
3. Desktop clients point their `loadURL` at the API origin; the APKs already
   talk HTTP — they just stop shipping a server.
4. Delete `sync-bundles.mjs` and the per-bundle `package-lock.json` duplication
   once only one bundle has dependencies.

**Exit criteria:** `npm test` runs the server suite once, not four times; the
four `src/` trees are gone; an installer build no longer copies server code;
`guard-canonical` still green.

---

## Phase 2 — Versioned migrations

**Ships:** a schema you can change without guessing.

1. `PRAGMA user_version` as the version counter; `db/migrations/NNN-name.sql`,
   forward-only, applied in order inside a transaction, failure = no boot.
2. Fold today's `schema.sql` (13 tables) and `migrations.sql` (613 lines) into
   `001-initial.sql`, and set `user_version` to 1 on existing databases after
   verifying their shape.
3. Every migration runs in CI against **two** inputs: an empty DB and a copy of
   the real 2026-12-01 backup. The second is what catches the mistakes.

**Exit criteria:** a fresh DB and a restored production DB reach the same
`user_version`; the boot log names the migrations it applied; the 8 `try/catch`
ALTERs are gone.

---

## Phase 3 — The tenancy decision (decision, not code)

There is no `clinic_id` or `tenant_id` anywhere in the server. It is
single-tenant by construction, and that is the most expensive thing to change
later.

- **One clinic, one install** (today's shape): stay on SQLite, skip this phase,
  and write down that decision so nobody adds a second clinic later by accident.
- **Sell to clinics**: add `clinic_id` to every table now, scope every query
  through one helper, move to Postgres. Retrofitting this into a live EMR is a
  multi-month project; doing it before Phase 1 ships is a week.

**Ships:** an ADR in `docs/` stating the choice and its consequences.

---

## Phase 4 — Auth and crypto choke points

**Ships:** one place that decides who may do what, and keys that can rotate.

1. `requireAuth` + `requireRole` mounted by default on the router; every public
   route listed explicitly and reviewed. Today 24 route files each check for
   themselves, which is 24 chances to forget.
2. Password hashing to argon2id (`pbkdf2v2:210000` is acceptable, argon2id is
   better and rehashes on login).
3. Key ring for PHI: blobs are already `v1.iv.tag.ct`, so add
   `PHI_KEYS={v1:…,v2:…}`, decrypt by the blob's version, encrypt with the
   newest, plus a `reencrypt-phi.mjs` pass with a `verify-phi` proof.
4. Delete every path that transports a password in the clear (P0.1 Step 2).

**Exit criteria:** an authz matrix test — every route × every role — proving
deny-by-default; a re-encryption pass that leaves `verify-phi` clean; zero
`req.auth.role ===` checks inside route handlers.

---

## Phase 5 — Retire the blockchain

**Ships:** the only legal exposure you have, gone from the codebase.

Keep the local hash-chained audit log — it is good and it is what an auditor
actually needs. Delete the anchoring: the Sepolia client, the RPC config, the
anchor key, the write path, and the `blockchain.js` routes. If a customer later
demands external proof, re-add hashes-only anchoring behind
`assertHashOnlyAnchor`, which already exists and already works.

**Exit criteria:** no outbound RPC calls (assert it in a test); audit chain still
verifies; `BLOCKCHAIN_MODE` and the key are gone from `.env`.

---

## Phase 6 — Ops and proof (continuous, from now on)

- Backups: nightly, offsite, and a **scheduled** restore drill — the manual drill
  in `STANDBY-RUNBOOK.md` §7 becomes a cron job that appends a row.
- Logs: structured, with a redaction allowlist that drops any field matching the
  PHI columns; a test asserting no PHI reaches the logger.
- Error tracking and uptime ping wired to a real destination.
- `test` script in every app (three of the four have none).
- Compliance, in this order and none of it substitutable by code: signed BAAs for
  every subprocessor → the S8 notification decision closed → pentest → certificate.

---

## What this plan does not touch

`src/crypto.js` (the AES-GCM implementation), the audit hash chain,
`verify-backup.mjs`, `restore-backup.mjs`, `deploy-hardened.sh`,
`verify-phi.mjs`, and the 360-check `verify` suite. Those work, they were
expensive to get right, and every phase above leans on them. Rewrite structure,
keep behaviour.

## Sequencing note

Phases 1, 2, 4 and 5 touch the same files. Do them in the order written, one PR
per step, with `npm run precommit` green before each merge. If a phase starts to
feel like it needs the whole system at once, it has been scoped too wide — cut it
in half and ship the half.
