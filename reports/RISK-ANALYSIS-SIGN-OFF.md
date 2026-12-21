# VELTRUVIA Security Risk Analysis — Signature Page

**Status:** ready for the clinic's named security officer to complete and sign.
**Technical inputs (attachments):** `RISK-REGISTER.md` (risk table and ratings),
`HIPAA-CONTROLS.md` (45 CFR §164.312 crosswalk), `DATA-GOVERNANCE.md`,
`BAA-TRACKER.md`, `COMPLIANCE-CHAIN.md`.

Fill the boxes below. Sign and date. Keep the signed copy in the clinic's
compliance records. Do not commit the signed copy to the repository.

## 1. Clinic details

| Field | Entry |
|---|---|
| Clinic legal name | |
| Address | |
| Deployment (host, region) | AWS Lightsail, Mumbai (ap-south-1), one install for this clinic |
| Software version reviewed | |
| Date of review | |
| Security officer (name, role) | |
| Other participants | |

## 2. Technical safeguards reviewed

The officer confirms they read the attached crosswalk and the live evidence it
cites, and that the following controls are in place for this deployment:

- [ ] Access control: named accounts, role gates, session expiry, optional TOTP.
- [ ] Audit controls: append-only audit log with hash chain; reviewed on a schedule.
- [ ] Integrity: database integrity check, atomic snapshots, encrypted offsite copies.
- [ ] Authentication: password hashing; lockout; 2FA available.
- [ ] Transmission security: TLS via reverse proxy; HSTS; encrypted backups.

## 3. Administrative items owned by the clinic

Mark each one done, or record the plan and date.

| Item | Status / plan | Owner | Due |
|---|---|---|---|
| Named security officer | | | |
| Workforce training and sanctions policy | | | |
| Signed BAAs for every service that can see PHI (or service switched off) | | | |
| Contingency plan tested (quarterly restore drill) | | | |
| Audit log retention schedule (6 years) | | | |
| Facility access: locked room, full-disk encryption on server PC | | | |
| CDS use policy signed (`reports/CDS-USE-POLICY.md`) | | | |
| Incident response and breach notification procedure | | | |

## 4. Open risks accepted at this review

| Risk ID | Description (from `RISK-REGISTER.md`) | Accepted by | Date |
|---|---|---|---|
| C1 | Interaction rules are static, not a live feed | | |
| C2 | Dose ranges exist for only about ten drugs | | |
| C4 | 31 supportive-care entries lack text | | |
| S2 | PHI key lives on the same host as the database | | |
| S5 | No WAF active in front of the host | | |
| O3 | Single host, no warm standby | | |
| P1 | No signed BAA with a clinic yet (closes with this clinic's agreement) | | |
| P4 | Windows installers not yet signed by a public authority | | |

Add any row found in this review that is not in the register:

| New risk | Likelihood | Impact | Mitigation | Owner | Due |
|---|---|---|---|---|---|
| | | | | | |

## 5. Sign-off

I confirm that I reviewed the risk analysis for this deployment, that the
controls listed above were checked, and that the open items have an owner and
a date. This analysis will be reviewed at least once a year and after any
security incident.

| Field | Entry |
|---|---|
| Security officer signature | |
| Name (print) | |
| Date | |
| Next review date | |
| Clinic director signature (optional) | |
| Date | |

*Template owner: VELTRUVIA operations. Source of risk text: `RISK-REGISTER.md`
(reviewed 2026-12-21, build 2.7.14).*
