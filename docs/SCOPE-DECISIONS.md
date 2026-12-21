# Scope decisions — 2026-12-21

Owner: VELTRUVIA operations. These are product and deployment decisions, not
clinical advice. A new ADR supersedes a row here; do not edit history.

| # | Question | Decision | What it closes |
|---|---|---|---|
| D1 | Tenancy | One clinic, one install. `docs/ADR-001-tenancy.md` stands until a business reason changes it (then v3.0, months of work). | F6 |
| D2 | Deployment path | Production runs systemd + git checkout on AWS Lightsail (Mumbai), per `DEPLOY-AWS.md`. The `Dockerfile` and `docker-compose.yml` are **development-only** and are not a production path. `scripts/verify-docker.sh` is available on a Docker host if this changes. | E2 |
| D3 | Features without a screen | **API-only, documented, no screen:** DICOM STOW (`POST /api/interop/dicom/stow`) and FHIR allergy import (`POST /api/fhir/AllergyIntolerance`). **Has a screen:** 837P export (billing tab), breach register, HIPAA role/retention admin. `public/docs.html` labels the API-only rows. | F4 |
| D4 | EU / GDPR clinics | Out of scope for now. No EU clinic is served until a signed DPIA, subprocessor list and lawful transfer basis exist (`DATA-GOVERNANCE.md`, `DATA-FLOW.md`). This is a known limit, not a defect. | B4 |
| D5 | Decision support use | The clinical decision support is an advisory check, never a prescription. A clinician signs every order. Each clinic signs the one-page policy in `reports/CDS-USE-POLICY.md` and trains staff on it. | C4 |
| D6 | Desktop apps in containers | Not needed. Electron apps ship as installers; this stays a known limit. | F3 |

## Open decisions (need the owner or a clinic)

| # | Question | Blocked on |
|---|---|---|
| D7 | Interaction rules: stay static (`live: false`) until a licensed feed is bought | Vendor quotes (§A5) |
| D8 | PHI key in AWS KMS | Owner creates the KMS key and IAM role (§A2) |
| D9 | Edge WAF + DNS to Cloudflare | Owner account, domain, BAA plan (§A1, §E5) |
