# VELTRUVIA — Compliance Chain

**Status read:** 2026-12-06 · **Product version:** 2.7.5
The four items that no commit can close, on one page: owner, clock, status, evidence.

Sources, so nothing here is new: `PILOT-PREP.md` §10 · `RISK-REGISTER.md` P1/P4 ·
`HIPAA-CONTROLS.md` §164.308/316 · `CERT-PATH.md` · `reports/S8-COUNSEL-BRIEF.md` ·
`BAA-TRACKER.md` · `reports/PROJECT-RATING-v2.7.2.md` §4.

---

## 1. The chain

| # | Gate | Owner | Clock | Status | Evidence / next action |
|---|---|---|---|---|---|
| 1 | **S8 breach decision** — discovery date (Decision A) and low-probability determination (Decision B) | counsel | **2027-01-13** on the earliest defensible discovery date (2026-11-14). India's DPDP Act 2023 says *without delay* with no 60-day cushion, so it may bind first | ⬜ **OPEN** — packet complete, nothing sent | `reports/S8-COUNSEL-BRIEF.md` (one page, two decisions) · `reports/S8-DISCLOSURE-PACK.md` (facts + notice template) · `reports/drafts/counsel-cover-email.md`. Send the email; the brief's appendix is the draft. 1,008 anchored events, 70 identifiers, proven-affected patients **1** (a floor, not a headcount) |
| 2 | **BAAs with every subprocessor** | clinic + ops | before any real PHI | 🟡 **1 of 9 signed** — AWS (Artifact, active 2026-09-27) covers the VM that holds the database. Cloudflare, Sentry, Resend, Twilio open; GitHub/DuckDNS to be recorded as reviewed; Gmail app-password path has no BAA and must stay off | `BAA-TRACKER.md` (per-vendor status, required clauses, the Gmail caveat) · `reports/drafts/baa-request-email.md` |
| 3 | **Third-party penetration test** | ops | none — it can be booked today; typical lead time 4–8 weeks | ⬜ **NOT BOOKED** — but the in-house evidence base is unusually complete, which shortens the engagement | `reports/drafts/pentest-rfq-email.md` → 2–3 firms. Bring: `pentest:http` 15 pass / 0 fail / 3 info (live, 2026-11-21); ZAP baseline + active on the demo build (1 Medium = CSP `style-src`, 1 Low = COEP, 120 active rules pass, no auth bypass); `pentest:auth` 35 pass / 0 warn / 0 fail / 0 skip incl. OTP and reset TTLs; Playwright pilot smoke 4/4 on the live host |
| 4 | **OV/EV code-signing certificate** | vendor | after 1–3 in practice, though technically independent | ⬜ **OPEN** — installers self-signed; SmartScreen "Unknown publisher"; published workaround is SHA-256 verification on `verify.html` + `SHA256SUMS.txt` | `CERT-PATH.md`: **SignPath Foundation is the $0 route and the repo is public** — apply first, Certum (~€25/yr) second, SSL.com/Sectigo if those stall. CI already reads `WINDOWS_PFX_BASE64` / `WINDOWS_PFX_PASSWORD`, so a cert needs no code change |

**Administrative items that belong to the clinic and are not in the four:** sign the risk
analysis (`RISK-REGISTER.md` is the input), name a security officer, workforce training and
sanctions policy, BitLocker + locked room for the server PC, and a written 6-year audit
retention schedule. Status per item in `HIPAA-CONTROLS.md` §164.308/316.

---

## 2. What waits on what

```
S8 counsel decision ──► (independent) ──► may force individual/HHS/DPB notification
BAAs                 ──► gate on real PHI ──► pilot PHI scope widening (Week 3)
Pentest              ──► book now ─────────► findings → fixes → retest (14 days)
Certificate          ──► needs nothing ─────► re-sign installers, regen SHA256SUMS + ymls
```

Two corrections to the usual reading:

- **The certificate does not wait for the pentest.** A reviewer wanting a pentest report
  before trusting the vendor is a different question from Windows refusing to name the
  publisher. If SmartScreen is the friction in front of you, apply to SignPath this week.
- **The pentest does not wait for the BAAs.** It is a read of *this* software, not of a
  contract; the S10 scope trap (an unrelated Render deployment advertised in the shipped
  OpenAPI `servers[]`) is already closed, so a scanner can no longer be steered off-target.

---

## 3. Why this is 5/10 on one scale and 8.4 on another

Both numbers are defensible because they measure different things, and quoting either
alone misleads:

| Axis | What it measures | Current | Where it comes from |
|---|---|---|---|
| **Documentation readiness** | Are the controls described, mapped to rule text, and evidenced? | **8.4 / 10** | `reports/PROJECT-RATING-v2.7.2.md` §1 — HIPAA crosswalk, data-flow map, risk register with mitigations, incident-response runbook, subprocessor list, retention and erasure tooling, dated live evidence per control |
| **Operating-chain readiness** | Could a clinic pass a review *today* and put real PHI in it? | **≈5 / 10** | This page: no counsel decision, one signed BAA of nine, no independent pentest, unsigned installers, no pilot clinic, bus factor of one |

The technical half is strong and verified against a running host, not just source: TLS 1.3 +
HSTS, every probed API route 401, role gates, TOTP for privileged roles, single-use TOTP and
reset tokens, AES-256-GCM PHI at rest, chain-hashed audit trail that announces a gap,
anomaly scan that cannot be muted and pages a human, nightly offsite backups with a 36 h
freshness guard. The paper half is where it stops.

---

## 4. What moves it

In order, and note that three of the four are somebody else's decision rather than a
sprint of work:

1. **Send the counsel email.** The clock is not hypothetical. A reply closes gate 1 or
   converts it into a notification obligation with dates.
2. **Request the BAAs.** Cloudflare and Sentry first — they see traffic and telemetry on
   every request. Turn Sentry off for the pilot if the plan is not bought.
3. **Book the pentest.** Lead time is the cost of waiting; the scope document is ready.
4. **Apply to SignPath.** Free, EV-grade, and it removes the "Unknown publisher" objection
   that every clinic IT person raises first.
5. **Get one real pilot clinic.** The software has never been used on a real patient by a
   real clinic, and no amount of readiness work substitutes for that.

Nothing in this list is code. The code items still open — the CSP inline-style conversion
that clears the only ZAP Medium (`docs/CSP-STYLE-MIGRATION.md`), dose ranges for ~10 drugs,
31 supportive-care entries without monitoring text — make the product better without
moving a single gate in this table.

---

**How to close a row:** `OWNER-ACTIONS.md` turns every open item in this page and in
the build report's §8.6 ledger into steps — who to contact, what to buy, what it
costs, and the evidence that counts as done.

*Owner: VELTRUVIA operations · Related: `PILOT-PREP.md`, `RISK-REGISTER.md`,
`HIPAA-CONTROLS.md`, `BAA-TRACKER.md`, `DATA-GOVERNANCE.md`, `CERT-PATH.md`,
`OWNER-ACTIONS.md`*
