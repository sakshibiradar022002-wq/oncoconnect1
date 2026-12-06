# VELTRUVIA — Business Associate Agreement Tracker

**Status read:** 2026-12-06 · **Product version:** 2.7.5 · **Owner:** clinic operator + VELTRUVIA ops
**Companion documents:** `DATA-GOVERNANCE.md` §5 (subprocessor list) · `HIPAA-CONTROLS.md`
§164.308/316 · `reports/drafts/baa-request-email.md` (the email to send) · `COMPLIANCE-CHAIN.md`
(the four gates on one page)

**Gate rule:** no real patient data reaches a provider in this table until its BAA is
signed and filed. The pilot may run on synthetic/skeleton records in the meantime
(`PILOT-PREP.md` §3, decision "PHI scope").

---

## 1. Status

| # | Provider | Purpose | PHI reaches it? | BAA status | Next action |
|---|---|---|---|---|---|
| 1 | **Amazon Web Services** (Lightsail) | Hosting — the server and its disk | Yes, all of it | ✅ **SIGNED** — accepted via AWS Artifact, active 2026-09-27; covers Lightsail/EC2 compute + storage (`DEPLOY-AWS.md`) | File the Artifact acceptance PDF with the clinic's records; re-check the covered-services list if the deployment ever moves off Lightsail |
| 2 | **Cloudflare** | Tunnel + edge in front of the VM | **Yes** — the tunnel terminates TLS at Cloudflare's edge, so the edge handles decrypted traffic. It is not a mere conduit and the conduit exception does not apply | ⬜ **OPEN** — needs a paid/business plan; Cloudflare does not offer a BAA on the free plan | Request via Cloudflare trust/compliance (draft ready). If a paid plan is refused, the alternative is a direct-to-VM TLS endpoint with no tunnel — `CONNECT-ANYWHERE.md` describes the trade |
| 3 | **Sentry** | Error telemetry, scrubbed in `src/observability/sentry.js` | Possibly — the scrub strips bodies/queries/cookies and redacts MRN-/pat_/lab_/email patterns, but a scrub is a filter, not a guarantee | ⬜ **OPEN** — BAA requires the Enterprise plan | Either buy the plan, or set `SENTRY_DSN` empty on any instance holding real PHI. Turning it off is free and loses only crash visibility |
| 4 | **Resend** (or any SMTP relay) | Appointment reminders, OTP, password reset | Yes when enabled — a reminder carries a name and an appointment date | ⬜ **OPEN** — `resend.com/legal/baa`, paid plan | Request the BAA, or keep mail disabled for the pilot (registration then needs admin-provisioned accounts, `PILOT-PREP.md` §3) |
| 5 | **Google (Gmail SMTP)** | Fallback mail path via `GMAIL_APP_PASSWORD` | Yes when enabled | ❌ **NO BAA PATH** — a consumer Gmail app password is not a covered service and cannot be contracted. Only Google Workspace under its HIPAA terms is | **Do not enable this path on an instance with real PHI.** Replace with Resend or Workspace before go-live |
| 6 | **Twilio** | Optional SMS reminders | Yes when enabled (phone number + appointment) | ⬜ **OPEN** — BAA via support ticket; disabled by default | Leave disabled unless SMS is a pilot requirement; then request the BAA first |
| 7 | **GitHub (Microsoft)** | Source + release artifacts | **No** — binaries and checksums only, never patient data | ⬜ **REVIEW, probably not required** | Record the decision: no PHI reaches it, so no business-associate function exists. Note it in `DATA-GOVERNANCE.md` §5 as reviewed rather than TODO |
| 8 | **DuckDNS** | DNS for `veltruvia.duckdns.org` | No — DNS resolves a hostname; queries reveal the hostname, not content | ⬜ **REVIEW, not required** | Record as reviewed. No contract exists and none is offered |
| 9 | **Ethereum Sepolia** | Audit-anchor hashes | **No** for new writes — `assertHashOnlyAnchor` refuses anything but `0x` + 64 hex. **Historically yes**: pre-2.6.8 anchors carried plaintext `targetId` | **Not a business associate** — a public permissionless testnet, no vendor relationship, no contract to sign | This is counsel question 4 in `reports/S8-COUNSEL-BRIEF.md` §4. Do not sign anything; it cannot be contracted |

**Count of the table:** 1 signed (the one that holds all the PHI) · 4 open (Cloudflare,
Sentry, Resend, Twilio) · 2 to be recorded as reviewed (GitHub, DuckDNS) · 1 with no BAA
path at all (Gmail app password) · 1 that cannot be contracted (Sepolia).

---

## 2. What a signed BAA has to contain

Minimum for 45 CFR §164.504(e), so a vendor's standard paper can be checked rather
than accepted on trust:

| Clause | What to look for |
|---|---|
| Permitted and required uses | Uses limited to the service described; no secondary use, no model training on the data |
| Safeguards | Administrative, physical and technical safeguards per §164.308/312/314 |
| Subcontractors | Flow-down: any subcontractor touching the data signs an equivalent agreement, and the vendor names them on request |
| Breach reporting | Report to the covered entity **without unreasonable delay and no later than 60 days** after discovery (45 CFR §164.410). For Indian patients, DPDP Act 2023 requires intimation **without delay** — the stricter clock governs, and it should be written into the BAA rather than assumed |
| Access and amendment | Supports the covered entity's §164.524/§164.526 duties within the vendor's capability |
| Return or destroy | At termination, return or destroy all PHI, and say so in writing; if neither is possible, extend the protections indefinitely |
| Accounting of disclosures | Enough logging to support §164.528 if the vendor makes any |
| HHS access | Books and records available to HHS for compliance review |

---

## 3. How to execute

1. Send `reports/drafts/baa-request-email.md`, one copy per vendor, placeholders filled.
   Check the self-serve portal first where one exists — it is usually minutes, not weeks.
2. Record the date requested in the row above the day the email goes out.
3. When a BAA is signed, record: **date signed**, the signatory, and where the PDF lives.
   **Do not commit the signed document** — it carries names and signatures. Keep it in the
   clinic's secure drive and note only its reference here.
4. Update `DATA-GOVERNANCE.md` §5 from TODO to dated status in the same pass, so the two
   documents never disagree.
5. Re-read the table before any PHI scope widening (`PILOT-PREP.md` §5, Week 3).

---

## 4. Honest bottom line

The single provider that holds the entire patient database is covered. Everything around
it — the edge that decrypts the traffic, the mailbox that gets a patient's name, the error
reporter that might catch a stray identifier — is not. Those are the gaps that make a
regulatory reviewer stop, and each one is a purchase order or an email, not a code change.

*Owner: VELTRUVIA operations · Related: `DATA-GOVERNANCE.md`, `COMPLIANCE-CHAIN.md`,
`HIPAA-CONTROLS.md`, `reports/drafts/baa-request-email.md`*
