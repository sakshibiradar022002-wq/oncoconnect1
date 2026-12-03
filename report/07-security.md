# Part 6 — The security and compliance stack

## 6.1 The controls, in the order a request meets them

Walking one API request through the Server is the clearest way to describe the security model:

1. **TLS** terminated by Caddy, HSTS on, TLS 1.3 offered.
2. **Helmet** headers: CSP with `script-src 'self'` and `script-src-attr 'none'` (no `unsafe-inline` for scripts), `nosniff`, frame options, referrer policy.
3. **CORS** not reflective; a foreign origin cannot ride a session.
4. **CSRF** origin check on mutations.
5. **Rate limits**: `apiLimiter` at 300 req/min per IP, tighter on login (30 attempts / 15 min), 60 req/min on slot calendars.
6. **Session**: httpOnly, `sameSite=lax`, `secure` in production, backed by a server-side session row so revocation is real, 7-day TTL with sliding refresh, immediate revocation on deactivation.
7. **Role gate**: `requireRole('doctor' | 'admin' | 'lab' | 'patient' | 'kv-*')` plus per-query ownership (`WHERE doctor_id = ?`, `canAccessMrn`).
8. **Validation**: `zod` on every body — 400 on bad input, never a 500.
9. **Database**: parameterised `db.prepare` everywhere, with an automated await-audit in `check.mjs` so a missing `await` cannot silently skip a write.
10. **Storage**: PHI columns and every shared JSON store AES-256-GCM encrypted, per-record IV, GCM auth tag.
11. **Audit**: an append-only local chain, plus optional hash-only anchoring.
12. **Observability**: Sentry for errors, structured error log, `/health?deep=1` for DB state.

Every one of those is covered by a test somewhere in this repo, and most of them by an HTTP-level test that boots a real server on a random port.

## 6.2 Cryptography

| Use | Primitive | Detail |
|---|---|---|
| Passwords | PBKDF2-SHA512 | 210,000 iterations, 16-byte salt, `timingSafeEqual` |
| PHI at rest | AES-256-GCM | Fresh 12-byte IV per record, blob `v1.<iv>.<tag>.<ciphertext>` |
| Session tokens | JWT | httpOnly cookie, server-side session row |
| TOTP | RFC 6238 | Dependency-free, 30-second step, single-use enforced |
| Offsite backups | AES-256-GCM | SHA-256 manifest, decrypt-verified before upload |
| Chain anchors | keccak/SHA-256 | `sha256(record)` + `sha256(targetId)`, hash-only enforced |
| Integrity | SHA-256 | Every imaging upload hashed on the way in, re-verified on the way out |

Two things I would call out as deliberately boring and correct:

- **The PHI key never appears in the tree.** It comes from `PHI_ENCRYPTION_KEY`, and the app refuses to start in production without it rather than generating a throwaway key.
- **Password hashes use SHA-512 at 210k iterations.** Not argon2. Argon2id would be better today; migrating a live hash store is a real project, so it is on the list rather than in the build.

## 6.3 The audit chain, and the day it became a problem

The local chain: every audited action appends a record, encrypted, to `data/chain.json`. One chain, all four apps. Tampering breaks the links, so a missing or edited record is detectable — which is the property HIPAA §164.312(c) is asking for.

On 27 September the chain was anchored to Sepolia, so an external party could verify that a record existed at a point in time without trusting the server. The contract is `AuditTrail.sol`, deployed at `0x601bfA130A709e55122234D046d57a6294aE9E7F`, admin-only, chain-linked entries.

Then in November I replayed the chain and found that the anchors were not carrying only hashes. **1,008 events, 70 distinct identifiers, 1 live patient MRN.** Everything about that is covered in §3.5 and §16.1. The architectural lesson is worth repeating here:

> An audit trail that leaves the building must be designed as a publication, not as a log.

The code fix is small (`assertHashOnlyAnchor`, plus hashed target ids). The consequence is not.

## 6.4 What the penetration testing actually found

Three passes, all documented with raw output in the repo:

**Passive HTTP audit — live production, 2.6.4, 21 November.**

`npm run pentest:http` against `https://veltruvia.duckdns.org`:

- **15 pass / 0 fail / 3 info**
- TLS 1.3, HSTS present
- CSP without `unsafe-inline` in `script-src`
- Every probed API route returned 401 unauthenticated
- CORS not reflective
- TRACE → 405
- Login limiter → 429 at attempt 6

**ZAP baseline — production, 2.6.8, 23 November.**

- **1 Medium / 1 Low / 5 Informational**, no blocking finding.
- Medium: CSP `style-src 'unsafe-inline'` on 4 responses.
- Low: Cross-Origin-Embedder-Policy missing on 2.
- Info: 11 suspicious comments, modern-web-app, cache-control advice, `appointments.ics` served non-storable.

**Active scan — demo build on localhost:3124, 24 November, ~41 minutes unattended.**

- **1 Medium / 1 Low / 5 Informational** — the same two findings.
- **120 other active rules PASS**: SQL injection, XSS, SSRF, XXE, path traversal, command/template injection, LDAP, padding-oracle probes.
- No authentication bypass, no admin route reachable unauthenticated.

**API scan of the same build:** lows and info only. The 61 "unexpected content type" entries are ZAP probing paths that 404 or 429.

**Auth-flow suite:** **35 pass / 0 warn / 0 fail / 0 skip** with `--expiry-waits` on the live VM, including real session-TTL waits, the loopback SMTP sink for mail-dependent flows, and the TOTP replay case that started as a failure and ended as a fix.

The one Medium deserves its own paragraph, because "we accepted it" is not an explanation. `style-src 'unsafe-inline'` is needed because the UI uses inline style attributes. The measured surface: **2,032** `style="…"` attributes, **462** `el.style.x` assignments and **11** `<style>` blocks per bundle, against one line of helmet config. Nonces and hashes do not cover style attributes, so the only way to clear it is to convert every attribute — a UI rewrite with no security benefit beyond removing a cosmetic-override risk, because an inline style cannot execute script under `script-src 'self'` + `script-src-attr 'none'`. It is accepted with the cost counted, not assumed.

## 6.5 HIPAA: the crosswalk, and what software cannot do

`HIPAA-CONTROLS.md` maps the technical safeguards one by one:

| Section | What the build does |
|---|---|
| §164.312(a)(1) Access control | Unique user ids, emergency access path, automatic logoff, encryption at rest |
| §164.312(a)(2)(i)–(iv) | Role-based access, TOTP, session TTL, AES-256-GCM |
| §164.312(b) Audit controls | Append-only encrypted chain, per-action records, anomaly scan |
| §164.312(c)(1)–(2) Integrity | GCM auth tags, chain links, SHA-256 on imaging, DB snapshots verified |
| §164.312(d) Authentication | PBKDF2 hashes, revocable sessions, TOTP, doctor approval workflow |
| §164.312(e)(1) Transmission | TLS 1.3, HSTS, CSP, LAN HTTPS guide |
| §164.308/316 Administrative | Checklist for the clinic, not code |

And a section titled **"Honest gaps (what software cannot do for you)"**, which is the most important page in the compliance set:

- No signed BAA with a customer yet.
- No completed administrative checklist.
- No third-party penetration test (the ZAP runs are automated, not an assessor).
- No formal risk analysis signed by an officer.
- No real clinic pilot.
- No OV/EV code-signing certificate, so Windows still says "Unknown publisher".

Those are risk register items P1, P3 and P4 and they are all **external**. No amount of code closes them.

## 6.6 The governance document set

This is unusual for a project of this size and it is deliberate — 2,923 lines of Markdown in the repo root, written so that a buyer's lawyer has something to read:

- `HIPAA-CONTROLS.md` — the crosswalk above.
- `DATA-FLOW.md` — where PHI goes, component by component.
- `DATA-GOVERNANCE.md` — subprocessors, BAA status, retention, residency.
- `RISK-REGISTER.md` — 20 risks with severity × likelihood, mitigation, residual status, evidence dates.
- `INCIDENT-RESPONSE.md` — who does what, in what order, with breach-notification timers.
- `SUPPORT-POLICY.md` — RPO ≤ 24 h, RTO 4–8 h, severity definitions.
- `STANDBY-RUNBOOK.md` — warm-standby cutover, not yet enabled.
- `PENTEST-SCOPE.md` — 449 lines: scope, methodology, findings, and what is out of scope.
- `ACCESS-CONTROL.md`, `CERT-PATH.md`, `KEYSTORE.md`, `TLS-LAN.md`, `CONNECT-ANYWHERE.md`.
- `UPGRADE-PATHS.md`, `MULTI-CLINIC-PLAYBOOK.md`, `PILOT-PREP.md`, `DEPLOY-AWS.md`, `DEPLOY-GCP.md`, `BUILDING.md`, `RELEASE-CHECKLIST.md`.

The risk register is the document I would point an auditor at first, because every row has an evidence date and a status word that means something: **Closed** requires evidence, **Mitigated** requires a working control, **Accepted** requires a named residual. Nothing is marked closed on vibes.

## 6.7 The register, compressed

| ID | Risk | Rating | Status |
|---|---|---|---|
| C1 | Wrong drug / interaction | H | Accepted, 85 rules monitored |
| C2 | Overdose | M | Known gap: ~10 drugs have ranges |
| C3 | Cross-reactive allergy | M | Accepted, depends on entry completeness |
| C4 | 31/201 supportive-care entries lack text | M | Open TODO, coverage locked ≥80% |
| C5 | Software treated as clinical judgment | M | Accepted, advisory role labelled |
| S1 | Unauthorised PHI access | H | Mitigated, 15/0/3 and ZAP evidence |
| S2 | PHI readable at rest | M | Accepted, key on same host |
| S3 | SQL injection | L | Mitigated |
| S4 | XSS / supply chain | L | Mitigated, inline styles accepted with cost measured |
| S5 | Credential stuffing | M | Accepted, no WAF |
| S6 | Insider misuse | M | Mitigated, anomaly cron + Healthchecks |
| S7 | Secrets leak via repo | L | Mitigated |
| S8 | Identifiers on public ledger | **H** | **Disclosure happened**, counsel decision open |
| S9 | Share links are bearer tokens | L | UI removed, expiry probe due 2026-12-02 |
| S10 | Unmanaged public deployment advertised | M | **Closed** 2026-11-25 (deployment gone) |
| S11 | TOTP replay | L | **Closed** 2026-11-24, retested |
| O1 | Data loss | M | Mitigated, freshness guard + offsite key custody fixed |
| O2 | Outage unnoticed | M | Mitigated, dead-man's switch live |
| O3 | Single VM | H | Accepted, no warm standby |
| O4 | Certificate expiry | M | Mitigated, Caddy + monthly check |
| O5 | Failed deploy bricks service | L | Accepted, restore is the rollback |
| P1 | HIPAA obligations unmet at a clinic | H | External, open |
| P2 | Subprocessor transparency | M | Accepted, EU/GDPR out of scope |
| P3 | Unproven in production | H | External, open |
| P4 | Unsigned Windows binary | H | External, open |

Two rows are the whole story of the project's honesty: S8 is high and cannot be closed, and P3 says the product has never been used by a real clinic. Everything else is engineering that can be done.
