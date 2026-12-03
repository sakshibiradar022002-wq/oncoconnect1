# Appendix C — Environment variables the code reads

45 distinct variables, extracted from `process.env.*` across the Server bundle (was 42 at 2.6.8; 2.7.1 adds `SESSION_IDLE_MIN`, `SESSION_ABSOLUTE_MIN` and `ANCHOR_DRIFT_GRACE_MIN`). Most are optional; the two that are required in production are `JWT_SECRET` and `PHI_ENCRYPTION_KEY`.

| Variable | Variable | Variable |
|---|---|---|
| ANCHOR_DRIFT_GRACE_MIN | ANCHOR_PRIVATE_KEY | APP_COMMIT |
| AWS_LAMBDA_FUNCTION_NAME | BACKUP_INTERVAL_MS | BLOCKCHAIN_MODE |
| CAPACITOR_ORIGINS | CORS_ORIGINS | DB_EPHEMERAL |
| DB_PATH | ELECTRON_RUN | EMAIL_FROM |
| GMAIL_APP_PASSWORD | GMAIL_USER | HOST |
| LIBSQL_URL | MLLP_ENABLED | MLLP_HOST |
| MLLP_PORT | NETLIFY | NODE_ENV |
| PHI_ENCRYPTION_KEY | PORT | REQUIRE_DOCTOR_APPROVAL |
| RESEND_API_KEY | SENTRY_DSN | SEPOLIA_RPC_URL |
| SESSION_ABSOLUTE_MIN | SESSION_IDLE_MIN | SESSION_TTL_MIN |
| SMTP_FROM | TLS_CERT | TLS_KEY |
| TLS_LAN_PORT | TURSO_AUTH_TOKEN | TURSO_DATABASE_URL |
| TWILIO_ACCOUNT_SID | TWILIO_AUTH_TOKEN | TWILIO_FROM |
| VAPID_PRIVATE_KEY | VAPID_PUBLIC_KEY | VELTRUVIA_DEMO |
| VELTRUVIA_DEMO_PASSWORD | VELTRUVIA_TEST_MODE | VERCEL |

The three that changed behaviour in 2.7.1:

| Variable | Default | What it does |
|---|---|---|
| `SESSION_IDLE_MIN` | 30 | Minutes a non-stay-logged-in session may sit idle before the row is revoked and the next request gets `code: "idle_timeout"` |
| `SESSION_ABSOLUTE_MIN` | 720 | Hard cap on a browser session's lifetime, counted from login |
| `ANCHOR_DRIFT_GRACE_MIN` | 15 | How long the local chain head may disagree with the on-chain head before `/health/anchor` returns 503 |
