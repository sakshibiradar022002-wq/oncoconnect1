# Golden install — VELTRUVIA (one clinic, one VM)

This is the single reference install. Every new clinic copies this. Do not improvise.

## Prerequisites

- Ubuntu 24.04 VM (Lightsail $7 plan is fine).
- Static IP attached.
- Firewall: HTTP 80, HTTPS 443.
- A domain name pointing at the static IP.
- A clinic package from `scripts/provision-clinic.mjs`.

## Steps

1. SSH in: `ssh -i ~/.ssh/<clinic>.pem ubuntu@<ip>`.
2. Run the golden VM setup: `DOMAIN=<clinic-domain> bash scripts/setup-golden-vm.sh` (wraps the `.freebuff/` node24, service, caddy, backup and timer scripts).
3. Copy the app bundle to `/home/ubuntu/veltruvia/app`.
4. Copy the clinic package's `.env` to `/home/ubuntu/veltruvia/app/.env` (mode 600).
5. Append `caddy-snippet.txt` to `/etc/caddy/Caddyfile`.
6. Reload caddy: `sudo systemctl reload caddy`.
7. Restart the app: `sudo systemctl restart veltruvia`.
8. Init the database: `cd /home/ubuntu/veltruvia/app && npm run init-db`.
9. Verify PHI: `node scripts/verify-phi.mjs`.
10. Validate the package: `node scripts/provision-clinic.mjs --check <package-dir>`.
11. Smoke test: admin login, create a patient, write a prescription, run an interaction check.
12. Confirm Sentry events arrive tagged with the clinic slug.
13. Turn on the backup timer and the weekly restore-drill timer (`sudo bash .freebuff/vm-restore-drill-install.sh`); add one line to the offsite pull script.
14. Run a restore drill (STANDBY-RUNBOOK.md §7) and record the result.

## Rules

- One clinic per VM. Never share a database between clinics.
- Never reuse a `PHI_ENCRYPTION_KEY` or `JWT_SECRET` across clinics.
- `VELTRUVIA_DEMO` must be `false` on a real clinic.
- Do not add `clinic_id` or `tenant_id` to any table (ADR-001).
