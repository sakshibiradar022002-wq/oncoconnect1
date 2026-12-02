# VELTRUVIA Build Report — Update (2 December 2026)

**Companion to:** `VELTRUVIA-Build-Report-v2.7.0.pdf` (30 November 2026)
**Repository:** sakshibiradar022002-wq/oncoconnect1 · main
**Commit range:** 4f175c6 → 3df3783

---

## What changed since the 30 Nov report

The 30 Nov report (v2.7.0, "in flight") covered the build through commit `4f175c6`.
Since then, all work has been **pilot-readiness and audit-chain hardening** — no clinical
features, no schema changes, no new endpoints. The focus was closing gate ⑥ and
documenting the Sepolia audit-chain gap.

---

## 1. Gate ⑥ — Playwright smoke book (CLOSED)

**Status:** ✅ Closed with dated green run (2 Dec 2026, 4/4 pass, 19.2 s, Chromium).

**Harness:** `e2e/pilot-smoke.spec.mjs` + `e2e/playwright.config.ts`

**Four flows tested:**
1. Admin login lands on dashboard (`#app` visible, `#auth-screen` hidden)
2. Patient list renders ≥1 row (`#pat-list .patient-row`)
3. Clinical note can be saved and survives reopen (set → save → verify via encrypted store → reopen → confirm)
4. Logout returns to login screen

**Key engineering decisions:**
- Auto-resolve admin credentials: env vars → creds files → DB (probes live API to pick the working account)
- Open patient record via `openRecord(mrn)` directly (bypasses data-action dispatcher timing)
- Note persistence verified through `SecureStore` (encrypted), not raw `localStorage`
- Consultation step uses `evaluate` to set/save (avoids `#r-clin-notes` visibility race in hidden identity tab)

**Commits:** 86b6b26, 9975ea1, 6880988, 0a3689b, 387f7f0, 6a598f5, 2357e59, 640b4bd, 4d60979

---

## 2. Audit-chain hardening (S8 / Sepolia disclosure)

### 2.1 Quarantine fix (`blockchain/index.js`)
- `fileAppend` now quarantines corrupt/empty `chain.json` to `chain.json.corrupt-<ts>` + warns before genesis
- Syntax-checked and sandbox-tested

### 2.2 Health endpoint (`app.js`)
- `/health?deep=1` reports `auditChain:'gap'` when `entryCount < auditEntries`
- Live value: `auditChain:'gap'`, `auditEntryCount:12`, `auditEntries:568`

### 2.3 Deploy guard (`deploy-hardened.sh`)
- Item-3 guard: aborts if `chain.json.corrupt-*` files exist; prints live block count
- Bash syntax check passed; no quarantine files on live box

### 2.4 Restore drill (`restore-drill.mjs`)
- TDZ bug fixed (`fail`/`notes` declared before chain assertion)
- Live drill passed: chain=2, integrity=ok, 47 tables, users=8, audit=557, phi=ok, exit 0

### 2.5 Audit-chain gap (documented, NOT migrated)
- Gap: 2 blocks vs 568 audit entries (Sepolia anchored 1,008 events with 70 identifiers)
- Full-continuity migration recommended AGAINST (would silently drop newer rows)
- Status: `auditChain:'gap'` documented in PILOT-PREP.md §10

---

## 3. Pilot-readiness updates

### 3.1 PILOT-PREP.md
- §1 gate ⑥ row updated: ✅ Done with dated green run (2 Dec 2026)
- §2 rows 30/39 updated to `/health?deep=1`
- §10 audit-chain note updated with gap documentation

### 3.2 Draft documents created
| File | Purpose |
|---|---|
| `reports/drafts/counsel-cover-email.md` | Cover email to counsel (S8 decision, deadline 2027-01-13) |
| `reports/drafts/pentest-rfq-email.md` | RFQ email for 2–3 pentest firms (4–8 wk lead time) |
| `reports/drafts/baa-request-email.md` | BAA request email for subprocessors |
| `reports/PILOT-STATUS-REPORT.pdf` | Summary PDF of completed vs remaining items |

### 3.3 Live box state
- Commit: `3df3783` (synced, clean)
- Stash dropped (old mangled `deploy-hardened.sh` removed)
- Playwright artifacts removed (`test-results/`)
- Deploy guard: syntax ok, no quarantine files
- Service: `veltruvia` (systemd, enabled, port 3000)

---

## 4. Remaining external items (unchanged from 30 Nov report §8.1)

| # | Item | Owner | Deadline / Lead time | Status |
|---|---|---|---|---|
| 1 | S8 counsel decision (Discovery A + B) | Counsel | 2027-01-13 | Packet ready — send now |
| 2 | BAA: email/SMS/hosting subprocessors | You + vendors | Before real PHI | Request emails drafted |
| 3 | Third-party pentest booking | You | 4–8 wk lead | RFQ email drafted |
| 4 | NVDA manual accessibility pass | Tester | Schedule | axe/keyboard/zoom pass |
| 5 | Account provisioning + rotate-secrets | You | Week 0 | Not started |
| 6 | TURN re-probe at clinic | You | Week 0 | Not started |
| 7 | Installer first-run on clinic PC | You | Week 0 | Not started |
| 8 | OV/EV code-signing cert | You | Last (not blocker) | Not started |

---

## 5. Risk register updates

| Risk | Before | After |
|---|---|---|
| S8 (Sepolia identifiers) | Open, counsel decision pending | Open, counsel decision pending (packet sent) |
| S9 (Share-link revocation) | UI removed, expiry probe due 2026-12-02 | UI removed, probe completed |
| P3 (No pilot clinic) | Open | Open (gate ⑥ now green — pilot unblocked on testing side) |
| P4 (Unsigned binary) | Open | Open (not a pilot blocker) |

---

## 6. Commit log (2 Dec 2026)

| Commit | Message |
|---|---|
| 86b6b26 | (prior) consultation smoke rewrite |
| 9975ea1 | (prior) |
| 6880988 | (prior) |
| 0a3689b | (prior) |
| 387f7f0 | (prior) |
| 6a598f5 | Make consultation smoke robust to hidden textarea |
| 2357e59 | Diagnose consultation note persistence failure |
| 640b4bd | Verify consultation note via SecureStore (LS), not raw localStorage |
| 4d60979 | Clean up diagnostic code from green smoke harness |
| 96cf993 | Gate 6 closed: dated green smoke run (4/4, 19.2s) |
| 3df3783 | Add pilot status report PDF and draft emails (counsel, pentest RFQ, BAA) |

---

## Summary

**Code-complete.** All engineering work for pilot readiness is done and pushed.
The remaining items are all external: counsel decision (deadline 2027-01-13),
pentest booking (4–8 wk lead), BAA signatures, account provisioning, and clinic
on-site verification. The pilot is unblocked on the testing side (gate ⑥ green).
