# Appendix B — Every file in the root, and why it exists

A new reader should be able to open the repository and know what each root file is for without opening it.

| File | What it is |
|---|---|
| `README.md` | What the four apps are, daily workflow, first run, config, data locations, resilience, known limitations |
| `BUILDING.md` | How the exes relate to the source, rebuilding, size and signing, APK builds, deploy to the app folders |
| `RELEASE-CHECKLIST.md` | The tag rules and the steps before a release |
| `RELEASE-NOTES-2.5.0.txt` | Notes for 2.5.0 |
| `RELEASE-NOTES-2.6.8.txt` | Notes for 2.6.8: imaging, security, ops, data quality, open items |
| `RELEASE-NOTES-2.6.9.txt` | Notes for the size and publish-safety work that 2.7.0 carries |
| `RELEASE-NOTES-2.7.1.txt` | Notes for 2.7.1: session caps, anchor health, strict-by-default scan, CDS honesty — and what deliberately is not in it |
| `RELEASE-NOTES-2.7.5.txt` | Notes for 2.7.5: Doctor ships the backend, same-origin downloads, PWA banner removed |
| — | 2.7.6, 2.7.7 and 2.7.8–2.7.13 have no notes file in the tree: their GitHub releases carry the auto-generated changelog, which is the honest statement of their scope |
| `SECURITY.md` | How to report a vulnerability, and what is in scope |
| `ACCESS-CONTROL.md` | Roles, permissions, and the admin approval workflow |
| `CERT-PATH.md` | Code-signing certificate path and the trust chain |
| `KEYSTORE.md` | Android keystore and Windows certificate lifecycle: backup, rotation, consequences |
| `HIPAA-CONTROLS.md` | §164.312 technical-safeguard crosswalk plus the honest gaps |
| `DATA-FLOW.md` | Where PHI goes, component by component |
| `DATA-GOVERNANCE.md` | Subprocessors, BAA status, retention, residency |
| `RISK-REGISTER.md` | 25 risks with severity, likelihood, mitigation, residual status and evidence dates |
| `PENTEST-SCOPE.md` | 449 lines: scope, methodology, findings, out-of-scope |
| `INCIDENT-RESPONSE.md` | Who does what, in what order, with breach-notification timers |
| `SUPPORT-POLICY.md` | RPO ≤ 24 h, RTO 4–8 h, severity definitions |
| `STANDBY-RUNBOOK.md` | Warm-standby cutover, written but not enabled |
| `PILOT-PREP.md` | What to check before a real patient touches the software |
| `UPGRADE-PATHS.md` | Version-to-version upgrade notes, including paid items |
| `MULTI-CLINIC-PLAYBOOK.md` | What changes when it is not one clinic |
| `CONNECT-ANYWHERE.md` | Cloud tunnels, QR pairing, and the free route rated A+ |
| `TLS-LAN.md` | HTTPS on a clinic LAN, and the Wi-Fi step per phone |
| `DEPLOY.md` | The short deploy path |
| `DEPLOY-AWS.md` | The production runbook: Lightsail Mumbai, Caddy, systemd, tunnels, evidence |
| `DEPLOY-GCP.md` | The alternative VM path |
| `SETUP-EMAIL.md` | Resend setup |
| `CLOUD-URL.txt` | The rotating quick-tunnel URL, with a name that says how permanent it is |
| `docker-compose.yml` | Single-service Server, loopback port, healthcheck, no-new-privileges |
| `Dockerfile` | The Server image |
| `package.json` | Root quality gate, verification, sync, size measurement, every script |
| `check.mjs` | The four-gate quality check |
| `sync-bundles.mjs` | Propagates the canonical Server bundle to the three clients |
| `site.manifest.json` | Static site deploy manifest |
| `restore-plan.json` | Restore procedure as data, not prose |
| `Install VELTRUVIA.bat` | Double-click installer for a Windows machine |
| `Start All VELTRUVIA.bat` | Start every app in the right order |
| `Launch Doctor.bat` / `Launch Lab.bat` / `Launch Patient.bat` / `Launch Server.bat` | One shortcut per app |

And the four app folders, each with the same shape:

```
VELTRUVIA <Role>/
  resources/app/
    electron/     main process, port handling, window, updater
    src/          the shared backend (identical in all four)
    public/       the UI (identical in all four)
    package.json  name, version, dependencies
    electron-builder.json  packaging config (identical across all four)
```

`scripts/` holds the operational surface: `verify-app.mjs`, `feature-sweep.mjs`, `measure-bundle.mjs`, `write-build-info.mjs`, `check-parity.mjs`, `seed-imaging.mjs`, `offsite-backup.mjs`, `verify-backup.mjs`, `restore-backup.mjs`, `rotate-secrets.mjs`, `wipe-accounts.mjs`, `audit-anomaly.mjs`, `anomaly-alert.mjs`, `check-anchor-drift.mjs`, `uptime-heartbeat.mjs`, `sepolia-replay.mjs`, `audit-rxnorm-cui.mjs`, `enrich-drug-labels.mjs`, `build-apk.mjs`, `gradle-stamp.mjs`, `check-cert-expiry.mjs`, `fetch-changelog.mjs`, `guard-canonical.mjs`, `install-hooks.mjs`, `deploy-hardened.sh`, `vm-update-safe.sh`, `vm-recover-doctors.sh`, `vm-fresh-db.sh`, and the `pentest/` folder.

`contracts/` is a Hardhat project: `AuditTrail.sol`, deploy script, four passing tests, plus `drug-labels-extra.txt` used by the label enrichment script.

`tests/` is the root suite (32 files; the run at 2.7.13 on 2026-12-17 was **248 pass, 0 fail**, and the bundle API suite was **42 pass, 0 fail**). The previous run at 2.7.7 was 238 pass. New files: `audit-chain.test.mjs` and `dose-ranges.test.mjs`. New scripts: `scripts/audit-chain.mjs`, `scripts/codemod-inline-styles.mjs`; new module `src/clinical/dose-ranges.js`; new data file `contracts/dose-ranges.reviewed.json` (zero entries). `reports/` holds the audit evidence: ratings (`PROJECT-RATING-v2.7.2.md` is the most recent one), the Sepolia replay JSON, the disclosure pack, ZAP output, RxNorm audit, pentest results. `site/` is the static site. `mobile/` holds the two Capacitor build targets.
