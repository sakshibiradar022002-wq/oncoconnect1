# VELTRUVIA Access Control Policy

**Version 1.0 · Effective 2026-10-05 · Applies to:** VELTRUVIA 2.5.0+
**Basis:** verified against `src/middleware/auth.js`, `src/routes/auth.js` and
the route-level access tests in `tests/server.api.test.mjs` (63/63 green,
2026-10-05). Capabilities that do not exist yet are marked **TODO**, not
described as if live.

---

## 1. Roles

| Role | Granted to | Created how | Typical reach |
|------|-----------|-------------|---------------|
| `admin` | Instance operator / clinic IT | First demo account or promoted by another admin | User management (approve/deactivate), full API, metrics |
| `doctor` | Clinicians | Self-registration → **inactive until an admin approves** when `REQUIRE_DOCTOR_APPROVAL=true` | CDS (interactions/allergy/dosage), notes, prescriptions, scheduling, FHIR/HL7 |
| `specialist` | Consulting clinicians | Admin-granted | Reduced doctor surface (see route `requireRole` lists) |
| `lab` | Partner laboratories | Admin-granted | Result submission routes only |
| `patient` / `kv-patient` | Patients | MRN-based portal enrollment; session subject is `<docId>::<mrn>` | Own record read, consent, appointments — **never** CDS or admin routes |
| `kv-lab` | Lab portal sessions | Lab login | Own results only, scoped by labId |

Role is carried in the signed session payload and re-checked **on every
request** by `requireRole(...)`; UI hiding is never the control.

## 2. Authentication

| Control | Status | Detail |
|---|---|---|
| Password hashing | Live | PBKDF2-SHA512, 210 000 iterations, per-user 16-byte salt (`crypto.js`) |
| Patient/lab portal passwords | Live | PBKDF2v2 + upgrade-on-login migration; plaintext never stored |
| Session | Live | httpOnly signed cookie, server-side revocable, logout invalidates (tested) |
| Brute-force throttle | Live | Persistent `login_attempts` lockout (per-identifier counter + `locked_until`) on doctor/admin login; `authLimiter` on `/api/auth`; `loginLimiter` on patient/lab login; `apiLimiter` 300 req/min API-wide |
| Admin approval gate | Live (opt-in) | `REQUIRE_DOCTOR_APPROVAL=true` → new accounts `active=0` until approved; login then returns 403 "pending admin approval" (tested) |
| TOTP 2FA | Live | Optional per account by default. Set `REQUIRE_PRIVILEGED_2FA=true` and a doctor/admin/specialist session is **enrolment-only** until an authenticator is bound (`code: TOTP_ENROLMENT_REQUIRED` on every other endpoint, enforced inside `authenticate` so no route can opt out); disabling 2FA is then refused with 409. Login returns `totpEnrolmentRequired: true`, and `GET /api/admin/2fa-coverage` lists who is still unenrolled |
| CSRF | Live | Cross-origin `Origin` on writes → 403 (tested) |
| SSO / SCIM / passkeys | **TODO** | Not implemented |

## 3. Authorization rules

1. **Deny by default** — routes without a public marker require `authenticate`.
2. **Least privilege per route** — clinical routes require `doctor` or `admin`
   explicitly (e.g. `/api/cds/*`); patient sessions get **403** on them
   (tested: allergy-check and dosage-check reject `kv-patient`).
3. **Row scope** — patient sessions are bound to their own MRN in the session
   subject; lab sessions to their labId.
4. **Admin self-protection** — an admin cannot deactivate their own account
   (tested → 400).
5. **No privilege escalation** — non-admin sessions hitting admin user
   management get 403 (tested); registration always creates `doctor`, never
   `admin`.
6. **PHI minimization in listings** — `/api/admin/users` never returns
   `password_hash` (tested).

## 4. Audit & accountability

- Every login (success/failure), logout, TOTP change, admin user action,
  allergy write (`cds.allergy_add`), and patient portal login writes to the
  `audit_log` table (actor, role, action, target, IP, timestamp).
- Audit events are hash-chained and anchored to Sepolia for tamper evidence
  (hashes only — no PHI on chain).
- **Live:** automated anomaly alerting on the audit stream (risk S6) —
  `scripts/audit-anomaly.mjs` (strict by default) and `scripts/anomaly-alert.mjs`
  (announces the verdict to Healthchecks) run on cron every 15 minutes.
- **Opt-in:** forwarding of audit events to an external sink — set
  `AUDIT_WEBHOOK_URL` (and `AUDIT_WEBHOOK_SECRET` to HMAC-sign each batch).
  Until it is set, the audit chain lives only on this host.

## 5. Session lifecycle

| Event | Effect |
|---|---|
| Logout | Session revoked server-side; cookie cleared (tested) |
| Deactivate account | Login blocked immediately with pending-approval message (tested); live sessions rejected at `authenticate` |
| Password change | `POST /api/auth/change-password` verifies the current password, rehashes, and revokes **every** session the account holds (reported as `sessionsRevoked`), then clears the cookie — so the next request needs the new password. `POST /api/auth/reset-password` already did this |
| Idle expiry | Two lifetimes since 2.7.1. Browser sessions: idle-killed after `SESSION_IDLE_MIN` (default 30 min — the row is revoked, so a replayed cookie cannot come back) and hard-capped at `SESSION_ABSOLUTE_MIN` (default 720 = 12 h from login). Stay-logged-in clients only (desktop software via Electron user agent, native apps via `x-veltruvia-native`, or an explicit `stayLoggedIn: true`): 7-day TTL (`SESSION_TTL_MIN`, 10 080) with sliding refresh past ⅔ of lifetime, no idle cap. Before 2.7.1 every session, browser included, was good for 7 idle days |

## 6. Review & offboarding

- Access lists reviewed at staff join/leave; admin deactivates (does not
  delete) to preserve audit continuity.
- Operator offboarding: transfer `admin` to another approved account **before**
  deactivating the last admin (self-deactivation is blocked, so a second admin
  always exists in practice).
- Quarterly: re-run `npm test` (route-level access suite) as evidence of
  control effectiveness.

## 7. Honest gaps (not yet implemented)

- MFA is mandatory only where `REQUIRE_PRIVILEGED_2FA=true`; the default
  deployment still allows a privileged account with a password alone.
- No IP allow-listing / device binding.
- No automated access-recertification workflow.
- No separate break-glass account procedure.

---

*Owner: VELTRUVIA operations · Related: `HIPAA-CONTROLS.md`, `RISK-REGISTER.md`,
`SECURITY.md`, `DATA-GOVERNANCE.md`*
