# S8 — Brief for Counsel

**System:** VELTRUVIA neuro-oncology EMR, currently v2.7.1 · **Prepared:** 2026-12-01
**Status:** decision input, not legal advice
**Companion documents:** `reports/S8-DISCLOSURE-PACK.md` (the facts and a notice template) · `reports/SEPOLIA-DISCLOSURE-ASSESSMENT.md` (analysis) · `reports/SEPOLIA-REPLAY-20261122.json` (machine-readable evidence)

> What follows is deliberately short: what became public, how many people it
> touches, the two decisions that need a date, and what we would need from you.

## 1. The facts

1. Between **2026-09-27T18:02Z and 2026-11-14T10:16Z** (48 days, blocks
   11,794,994 → 12,132,454) our audit-anchoring path wrote a plaintext
   `targetId` into transaction calldata on the **Ethereum Sepolia testnet**
   (chain ID `11155111`, contract `0x601bfA130A709e55122234D046d57a6294aE9E7F`).
2. **1,008** anchored events carry such a value: **70 distinct identifiers** —
   46 MRN-shaped strings, 21 email addresses, 3 free-text values.
3. Calldata on a public chain is world-readable, mirrored by explorers and
   indexers, and **cannot be deleted, redacted or amended** by us or anyone.
   Nothing on chain was encrypted.
4. The fault was fixed in v2.6.8 (`sha256(targetId)` plus a guard that refuses
   non-hash arguments), so the exposed population is closed. The fix does not
   affect what is already public.
5. A read-only join against the live store (2026-11-24) matched **1** of the 46
   MRN-shaped identifiers to a live patient record, 1 to a user account, and 1
   of the 21 email addresses to a user account. **Proven-affected patients: 1.**
6. That 1 is a **floor, not a headcount**. 45 of the 46 identifiers still appear
   in `audit_log.target_id`, so the system used them for real records; they no
   longer resolve to a patient row because the record was deleted or the MRN
   lives inside an encrypted store that cannot be enumerated without the PHI
   key. Patient email addresses held in encrypted blobs cannot be matched at
   all. A defensible upper bound would require decrypting the live PHI store,
   which our runbook forbids while the service is running.

An earlier enumeration by the operator reported 110 events. The chain replay
found 1,008 and `getEntryCount()` agrees. **110 is retracted; do not cite it.**

## 2. The two decisions

**Decision A — the discovery date.** The HIPAA 60-day clock (§164.404(b)) runs
from when we knew or should have known, not from the date of this brief. Four
candidate dates exist, each defensible and each moving the deadline:

| Candidate discovery date | Event | 60-day deadline |
|---|---|---|
| 2026-11-14 | last plaintext write; fault found and write path stopped | **2027-01-13** |
| 2026-11-19 | first enumeration of the on-chain population | 2027-01-18 |
| 2026-11-22 | full chain replay (the 1,008 figure) | 2027-01-21 |
| 2026-11-24 | join against the store (the affected-patient floor) | 2027-01-23 |

**Decision B — notify, and under which regime.** Under HIPAA the question is
whether a low-probability-of-compromise determination (§164.402(2)) is
sustainable. Under India's DPDP Act the standard is intimation to the Data
Protection Board and to each affected Data Principal *without delay*, which is
stricter than HIPAA and has no 60-day cushion. If both apply, the tighter one
sets the real deadline. We have not fixed the outer limits in the DPDP Rules
here; we want them confirmed rather than guessed.

## 3. What a low-probability determination would have to survive

§164.402(2) requires a risk assessment on four factors. Our reading, offered as
the thing to argue with:

| Factor | Our position | Bears |
|---|---|---|
| Nature and extent of PHI, including identifiers and re-identification risk | Identifier-shaped only, no diagnosis or treatment data — but an MRN is a direct identifier and 45 of them plausibly still resolve inside the system | **against** |
| The unauthorized recipient | The general public, permissionless, permanent; not a known limited party | **against** |
| Whether PHI was actually acquired or viewed | Unknown and unknowable; there is no access log for a public ledger | **against** |
| Extent of risk mitigation | Write path fixed; monitoring in place; the exposure itself cannot be undone | partly for |

Three of four factors are adverse. If counsel concludes notice is required, the
mechanics are: individuals without unreasonable delay and within 60 days of
discovery; HHS through the breach portal; media only if 500 or more residents of
one state are affected; and DPDP intimation to the Board.

## 4. Questions we are asking you

1. Which discovery date should we defend, and does our internal timeline support it?
2. Is a low-probability determination sustainable on these facts, or is notice required?
3. If notice is required: to whom (patients, staff accounts, email-only contacts), in what order, and what must the letter contain?
4. Does writing an MRN and an email address to a public test network constitute a disclosure requiring a business-associate analysis of the chain provider, given there is no vendor relationship and no contract?
5. Is there any action on the public record that is lawful and advisable — and is a burn address or counter-transaction spoliation in your view? We have done neither.
6. What should we do about the 45 identifiers we cannot resolve, given that resolving them needs a live-store decryption we have avoided?

## 5. Done, and deliberately not done

**Done:** write path fixed and regression-tested; chain replayed twice and
reconciled with `getEntryCount()`; last-write timestamp proven to precede the
fix; store join executed read-only and recorded; governance documents corrected
(`DATA-GOVERNANCE.md` §3, `DATA-FLOW.md` §B4, `RISK-REGISTER.md` S8); incident
response template ready (`INCIDENT-RESPONSE.md` §3); notice letter drafted with
placeholders only.

**Not done, on purpose:** no burn address, self-destruct or counter-transaction
(calldata cannot be removed, and an attempt resembles spoliation); no
decryption of the live PHI store to widen the headcount; **no notification
sent** — that is the decision above.

---

## Appendix — draft email to send with this brief

> **Subject:** VELTRUVIA — urgent decision needed on a data exposure with a 60-day clock
>
> Dear [COUNSEL],
>
> I need advice on a data exposure in a clinical system I operate, and one part of
> it is time-bound. Attached is a one-page brief; the supporting evidence is in the
> two documents it names.
>
> In short: between 27 September and 14 November 2026, an audit function wrote
> plaintext record identifiers — 46 MRN-shaped strings, 21 email addresses and 3
> free-text values, across 1,008 events — into transaction calldata on a public
> Ethereum test network. That data is world-readable and cannot be deleted. The
> fault is fixed and the write path is closed; the exposure is not reversible.
>
> A read-only match against my database proves one patient is affected and cannot
> bound the rest without decrypting production patient data, which I have not
> done.
>
> Two questions, in this order: (1) which discovery date should I defend, because
> it sets the 60-day clock — the earliest candidate puts it at 13 January 2027;
> and (2) whether a low-probability determination is sustainable, or whether I
> must notify individuals, HHS and the Data Protection Board.
>
> If you need it, I can provide the on-chain transaction list, the replay output
> and the internal timeline. I would like to speak this week.
>
> [Name, role, phone, email]
