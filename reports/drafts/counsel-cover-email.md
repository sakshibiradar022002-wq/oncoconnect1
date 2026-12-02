# Draft: Cover Email to Counsel — S8 Data Exposure

**To:** [COUNSEL NAME / FIRM]
**From:** [YOUR NAME], [YOUR TITLE]
**Date:** [TODAY'S DATE]
**Subject:** VELTRUVIA — urgent decision needed on a data exposure with a 60-day clock
**Attachment:** `reports/S8-COUNSEL-BRIEF.md`

---

Dear [COUNSEL],

I need advice on a data exposure in a clinical system I operate, and one part of
it is time-bound. Attached is a one-page brief; the supporting evidence is in the
two documents it names (`S8-DISCLOSURE-PACK.md` and `SEPOLIA-DISCLOSURE-ASSESSMENT.md`).

In short: between 27 September and 14 November 2026, an audit function wrote
plaintext record identifiers — 46 MRN-shaped strings, 21 email addresses and 3
free-text values, across 1,008 events — into transaction calldata on a public
Ethereum test network. That data is world-readable and cannot be deleted. The
fault is fixed and the write path is closed; the exposure is not reversible.

A read-only match against my database proves one patient is affected and cannot
bound the rest without decrypting production patient data, which I have not
done.

Two questions, in this order:

1. Which discovery date should I defend, because it sets the 60-day clock — the
   earliest candidate puts it at 13 January 2027?
2. Whether a low-probability determination is sustainable, or whether I must
   notify individuals, HHS and the Data Protection Board.

If you need it, I can provide the on-chain transaction list, the replay output
and the internal timeline. I would like to speak this week.

[YOUR NAME]
[YOUR TITLE]
[YOUR PHONE]
[YOUR EMAIL]

---

## How to use this draft

1. Replace the bracketed placeholders with your real details.
2. Attach `reports/S8-COUNSEL-BRIEF.md` (and optionally `S8-DISCLOSURE-PACK.md`).
3. Send. Do not delay — the earliest discovery date puts the deadline at
   2027-01-13.
4. When counsel replies, paste their answers into `S8-COUNSEL-BRIEF.md` §2
   as a dated amendment.
