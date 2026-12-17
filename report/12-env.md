# Appendix C — Environment variables the code reads

56 distinct variables in `src/`, extracted from `process.env.*` across the Server bundle at v2.7.13; 58 if the Electron-only `VELTRUVIA_DATA_DIR` and `VELTRUVIA_SERVER_URL` are counted (was 45 at 2.7.1). Most are optional; the two that are required in production are `JWT_SECRET` and `PHI_ENCRYPTION_KEY`. Four that the earlier editions listed are gone because the code that read them is gone: `ANCHOR_DRIFT_GRACE_MIN`, `ANCHOR_PRIVATE_KEY`, `BLOCKCHAIN_MODE` and `SEPOLIA_RPC_URL` — anchoring was retired and the chain is a local file.

| Variable | Variable | Variable |
|---|---|---|
| ALLOW_MIGRATION_ERRORS | LIBSQL_URL | TLS_CERT |
| APP_COMMIT | MLLP_ENABLED | TLS_KEY |
| AUDIT_WEBHOOK_SECRET | MLLP_HOST | TLS_LAN_PORT |
| AUDIT_WEBHOOK_URL | MLLP_PORT | TURSO_AUTH_TOKEN |
| AWS_LAMBDA_FUNCTION_NAME | NETLIFY | TURSO_DATABASE_URL |
| BACKUP_INTERVAL_MS | NODE_ENV | TWILIO_ACCOUNT_SID |
| CAPACITOR_ORIGINS | PHI_ENCRYPTION_KEY | TWILIO_AUTH_TOKEN |
| CLINIC_NAME | PHI_KEYS | TWILIO_FROM |
| CLINIC_NPI | PORT | VAPID_PRIVATE_KEY |
| CLINIC_PHONE | REQUIRE_DOCTOR_APPROVAL | VAPID_PUBLIC_KEY |
| CLINIC_TAX_ID | REQUIRE_PRIVILEGED_2FA | VELTRUVIA_DATA_DIR |
| CORS_ORIGINS | RESEND_API_KEY | VELTRUVIA_DEMO |
| DB_EPHEMERAL | SENTRY_DSN | VELTRUVIA_DEMO_PASSWORD |
| DB_PATH | SESSION_ABSOLUTE_MIN | VELTRUVIA_SERVER_URL |
| ELECTRON_RUN | SESSION_IDLE_MIN | VELTRUVIA_TEST_MODE |
| EMAIL_FROM | SESSION_TTL_MIN | VERCEL |
| GMAIL_APP_PASSWORD | SMART_AUTH_URL | X12_RECEIVER_ID |
| GMAIL_USER | SMART_ISSUER | X12_RECEIVER_NAME |
| HOST | SMART_TOKEN_URL | X12_SENDER_ID |
| — | SMTP_FROM | — |

The ones added since 2.7.1, and why:

| Variable | What it does |
|---|---|
| `REQUIRE_PRIVILEGED_2FA` | Forces TOTP enrolment for admin and doctor accounts; the release that added it also rotated existing sessions |
| `PHI_KEYS` | The key ring: old and new PHI keys side by side, so rotation can re-encrypt rather than lose records |
| `VELTRUVIA_DATA_DIR` | Where the database, keys and backups live, ahead of the install-root `data/` and `%APPDATA%/VELTRUVIA` defaults |
| `VELTRUVIA_SERVER_URL` | The cloud server the client should use, ahead of the saved config file and the LAN scan |
| `ALLOW_MIGRATION_ERRORS` | The escape hatch that turns a fatal migration failure back into a warning; default is fatal |
| `AUDIT_WEBHOOK_URL` / `AUDIT_WEBHOOK_SECRET` | The external audit sink, so the audit trail leaves the host that writes it |
| `CLINIC_NAME`, `CLINIC_NPI`, `CLINIC_PHONE`, `CLINIC_TAX_ID` | Letterhead and claim header identity, read from configuration instead of typed into a template |
| `SMART_*` | SMART on FHIR endpoints for the interoperability path |
| `X12_*` | 837P sender and receiver identity for claim export |

The three that set session behaviour in 2.7.1 are unchanged:

| Variable | Default | What it does |
|---|---|---|
| `SESSION_IDLE_MIN` | 30 | Minutes a non-stay-logged-in session may sit idle before the row is revoked and the next request gets `code: "idle_timeout"` |
| `SESSION_ABSOLUTE_MIN` | 720 | Hard cap on a browser session's lifetime, counted from login |
| `SESSION_TTL_MIN` | 10080 | The 7-day sliding TTL that desktop and native clients keep |
