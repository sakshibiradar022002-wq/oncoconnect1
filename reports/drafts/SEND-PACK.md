# SEND-PACK — every outbound message, pre-filled

**Purpose:** the four external gates each need one message sent. This file is those
messages with the facts already filled in, so sending them is copy-paste, not writing.
Everything here is drawn from the repo as of 2026-12-06, build 2.7.5.

Fill only: **your name, phone, email, and the clinic's legal name** (marked `[YOU]` /
`[CLINIC]`). Nothing else needs your judgement.

---

## 0. If you only have twenty minutes

Do **A** (counsel) and **D** (SignPath). A is the only one with a legal clock on it;
D is free and removes the "Unknown publisher" objection that stops every clinic install.
B and C can wait a week without changing your legal position.

---

## A. Counsel — the S8 disclosure decision

**Send to:** a healthcare-privacy lawyer, or your state/India bar's referral service if you
have none. One hour of review is enough for these two questions.
**Subject:** VELTRUVIA — urgent decision needed on a data exposure with a 60-day clock

> Dear [COUNSEL],
>
> I need advice on a data exposure in a clinical system I operate, and one part of it is
> time-bound. Attached is a one-page brief (`S8-COUNSEL-BRIEF.md`); the supporting evidence
> is in the two documents it names (`S8-DISCLOSURE-PACK.md`, `SEPOLIA-DISCLOSURE-ASSESSMENT.md`).
>
> In short: between 27 September and 14 November 2026, an audit function wrote plaintext
> record identifiers — 46 MRN-shaped strings, 21 email addresses and 3 free-text values,
> across 1,008 events — into transaction calldata on a public Ethereum test network
> (Sepolia). That data is world-readable and cannot be deleted. The fault is fixed and the
> write path is closed; the exposure is not reversible.
>
> A read-only match against my database proves one patient is affected and cannot bound the
> rest without decrypting production patient data, which I have not done.
>
> Two questions, in this order: (1) which discovery date should I defend, because it sets
> the 60-day clock — the earliest candidate puts it at 13 January 2027; and (2) whether a
> low-probability determination is sustainable, or whether I must notify individuals, HHS
> and the Data Protection Board.
>
> I can provide the on-chain transaction list, the replay output and the internal timeline.
> I would like to speak this week.
>
> [YOU] · [phone] · [email]

**Why the clock is real:** §164.404(b) runs from when you knew or should have known. India's
DPDP Act 2023 says *without delay* with no 60-day cushion, so if any patient is in India the
tighter clock governs.

---

## B. Business Associate Agreements

**Send one per row.** Start with the first two — they touch every request.

| To | Where | Ask for | Why it matters here |
|---|---|---|---|
| **Cloudflare** | cloudflare.com trust-hub / compliance contact (a paid plan is required for a BAA) | BAA covering the Tunnel service | The tunnel terminates TLS at Cloudflare's edge, so the edge handles decrypted traffic. It is not a conduit and the conduit exception does not apply |
| **Sentry** | sentry.io/legal/baa (Enterprise plan) — or skip it | BAA, or confirmation that no BAA is offered on the tier in use | Scrubbed error telemetry can still catch a stray identifier. Setting `SENTRY_DSN` empty costs nothing and closes this |
| **Resend** | resend.com/legal/baa | BAA for transactional email | Only if mail is enabled: a reminder carries a patient name and an appointment date |
| **Twilio** | support ticket, request BAA | BAA for SMS | Only if SMS reminders are switched on; they are off by default |

**Body** (same for each, swap the bracketed parts):

> Dear [VENDOR] Compliance Team,
>
> I operate VELTRUVIA, a neuro-oncology electronic medical record system subject to HIPAA
> (45 CFR 164), deployed on AWS Lightsail in Mumbai for a single clinic.
>
> I use [PRODUCT/SERVICE] for [PURPOSE]. I require a Business Associate Agreement before any
> protected health information reaches that service. Could you:
>
> 1. Confirm whether you offer a BAA for [PRODUCT/SERVICE] on the tier I am on;
> 2. Provide the BAA document or the self-serve portal link;
> 3. Tell me the execution process and timeline.
>
> Use of the service: [what data crosses it, e.g. patient name and appointment time in a
> reminder email], roughly [volume] per day. Account ID: [ID].
>
> [YOU] · [phone] · [email]

**Do not enable** the Gmail app-password mail path on any instance holding real PHI — a
consumer Gmail app password is not a covered service and cannot be contracted. If the pilot
needs mail, Resend or Google Workspace under its HIPAA terms is the route.

**Already covered:** AWS. The BAA was accepted in AWS Artifact on 2026-09-27 and covers
Lightsail compute and storage — the VM that holds the whole database. File that acceptance
PDF with the clinic's records and this row is done.

**Already decided, no email needed:** GitHub (binaries and checksums, no PHI) and DuckDNS
(DNS only) are reviewed-not-required. Sepolia cannot be contracted by anyone.

---

## C. Penetration test — request for quote

**Send to two or three of:** Cobalt (cobalt.io), Bishop Fox (bishopfox.com),
Trustwave, HackerOne. Lead time is typically 4–8 weeks, which is the whole reason to send
it before you need it.
**Subject:** RFQ — HIPAA web application + API penetration test (VELTRUVIA EMR)

> Dear [FIRM] security team,
>
> I am requesting a quote for a third-party penetration test of a healthcare web application
> ahead of a clinic pilot.
>
> **Target:** `https://veltruvia.duckdns.org` (production — passive only) plus a staging
> clone for active testing.
> **Stack:** Node.js/Express with an SPA frontend, JWT session cookies, role-based access
> (admin / doctor / specialist / lab / patient), PHI encrypted at rest with AES-256-GCM.
> **API:** ~28 route modules under `/api/*` — auth, OTP/2FA, sync, admin, clinical decision
> support, prescriptions, telehealth, HL7 v2 and FHIR, HIPAA consent and breach. OpenAPI at
> `/api/docs/openapi.json`.
> **Auth flows to test:** login and lockout, email OTP, password reset, session lifecycle,
> role escalation and IDOR, TOTP 2FA — the six-flow matrix is in the attached scope.
> **Out of scope:** volumetric DoS, social engineering, physical access, third-party
> services, real patient data.
>
> **Phases:** passive baseline; authenticated baseline per role including IDOR; manual auth
> flows; spec-driven API scan. Retest of fixed findings within 14 days.
>
> **Evidence I can hand you on day one** (all run by me, all on build 2.7.5, 2026-12-06):
> passive HTTP/TLS audit against production — 15 pass / 0 warn / 0 fail / 3 info, TLS 1.3,
> HSTS, TRACE 405, login limiter 429 at attempt 6, every probed API route 401; automated
> auth-flow suite — 33 pass / 0 warn / 0 fail / 1 skip on a fresh local build; ZAP baseline
> and an active scan on the shipped build — 1 Medium (CSP `style-src 'unsafe-inline'`),
> 1 Low (missing COEP), 120 active rules pass, no authentication bypass.
>
> Questions: fixed-price quote for this scope, earliest start, whether you test authenticated
> web apps and APIs rather than unauthenticated only, healthcare experience, and a sample
> report.
>
> [YOU] · [phone] · [email]

**Attach:** `PENTEST-SCOPE.md`.

---

## D. Code-signing certificate — SignPath Foundation (free)

**Where:** signpath.org — apply to the Foundation programme. It is free for genuine
open-source projects and gives an EV-grade signature.

**What the application asks, and what to answer:**

| Question | Answer |
|---|---|
| Project name / description | VELTRUVIA — a neuro-oncology electronic medical record suite (Server, Doctor, Patient, Lab) for a single clinic; Windows installers built with electron-builder |
| Repository | **Confirm which repo is public before applying.** `CERT-PATH.md` names `github.com/videju/veltruvia`; the repository wired into this workspace is `sakshibiradar022002-wq/oncoconnect1`. The programme requires a public repo, so name the one that is actually public |
| Licence | MIT (`LICENSE` in the repo root) |
| Who verifies the software | Clinic staff and the patients of one pilot clinic; no commercial redistribution |
| Build system | GitHub Actions, `.github/workflows/release.yml`, tag-triggered on `v*` |
| What gets signed | Windows NSIS installers and the portable zip, four apps, plus the auto-updater's yml |

**Once approved, no code change is needed.** The workflow already reads
`WINDOWS_PFX_BASE64` and `WINDOWS_PFX_PASSWORD` from repo secrets and skips the signing step
when they are absent (`CERT-PATH.md`).

**Fallbacks if the review stalls:** Certum open-source code signing (~€25/yr) or SSL.com
eSigner (~$70/yr, no USB token). Standard OV from Sectigo/DigiCert is the expensive route.

---

## E. What none of this fixes

These four messages close the *external* gates. They do not create a pilot clinic, a second
operator, or a signed contract with a covered entity — and `RISK-REGISTER.md` P1 stays open
until a real clinic signs something. That is the next conversation after these four, not
before them.

*Track what comes back in `BAA-TRACKER.md` (row status) and `COMPLIANCE-CHAIN.md` (gate
status). Do not commit signed agreements — record the reference only.*
