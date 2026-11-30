# Signing material — expiry and rotation

Who signs what, when it expires, and how to replace it. **No secrets here**:
passwords live only in `.keystore-pass` / `.codesign-pfx-pass` locally and in
the `VELTRUVIA_KEYSTORE_PASSWORD` / `CSC_KEY_PASSWORD` GitHub secrets. The
keystore files themselves are gitignored and never committed.

| Material | File | Used by | Expires |
|---|---|---|---|
| Android release keystore (self-signed) | `veltruvia-release.keystore` | `VELTRUVIA-Patient.apk`, `VELTRUVIA-Lab.apk` | **2054-04-14** |
| Windows code-signing cert (self-signed placeholder) | `veltruvia-codesign.pfx` | `*-Setup.exe` (via `CSC_LINK`) | record on the build machine — see below |

## Android keystore

- Alias `veltruvia`, RSA 2048, self-signed `CN=VELTRUVIA` (`O=VELTRUVIA, OU=EMR`).
- Created 2026-11-27; `notAfter = 2054-04-14 20:22:48 GMT` (≈27 years, from the
  certificate inside the v2.6.8 release APKs — read without the password).
- This key **is the app identity**. An APK signed with a different key cannot
  install over the old one (`INSTALL_FAILED_UPDATE_INCOMPATIBLE`); patients
  would have to uninstall and lose the app's local data. Renew/replace only if
  forced, and announce it.

## Windows code-signing certificate

The PFX is a self-signed placeholder (thumbprint
`41C3FA186F6E35C0A980FD401CC8EB096F03917A`), so SmartScreen still shows
"Unknown publisher" — see `CERT-PATH.md` for the CA route. The PFX is not in
the repo, so read its expiry on the build machine:

```powershell
Get-AuthenticodeSignature "dist\VELTRUVIA-Server-Setup.exe" | Format-List *
# or, for the cert file itself:
(Get-PfxCertificate "veltruvia-codesign.pfx").NotAfter
```

Record the date in the table above when it is known; a CA-issued cert is
typically valid 1–3 years, so it will need renewing far sooner than the Android
key.

## Expiry warning (automated)

`.github/workflows/cert-expiry.yml` runs monthly (and on demand) and posts a
warning annotation 30 days before either certificate lapses. It reads
certificate **metadata only** — passwords are passed with
`keytool -storepass:env` / `openssl -passin env:` and are never printed. It is
warn-only and can never block a push or a release.

Locally:

```bash
export VELTRUVIA_KEYSTORE_PASSWORD="$(tr -d '\r\n' < .keystore-pass)"
npm run cert:expiry                 # or: node scripts/check-cert-expiry.mjs
node scripts/check-cert-expiry.mjs --strict   # fail inside the 30-day window
```

Exit codes: `0` fine, `1` expired/unreadable, `2` nothing configured.

## Rotation runbook

Test every rotation on a throwaway tag before relying on it.

### Android (only when the key is lost or compromised)

```bash
keytool -genkeypair -v -keystore veltruvia-release.keystore -alias veltruvia \
  -keyalg RSA -keysize 2048 -validity 10000
base64 -w0 veltruvia-release.keystore   # → GitHub secret VELTRUVIA_KEYSTORE_B64
```

1. Update `VELTRUVIA_KEYSTORE_B64` (repo → Settings → Secrets and variables →
   Actions) and `VELTRUVIA_KEYSTORE_PASSWORD`.
2. Build signed release APKs (`npm run apk:patient -- --release`,
   `npm run apk:lab -- --release`) and confirm `app-release.apk` exists — never
   ship `app-debug.apk` or an unsigned variant.
3. Publish on a **fresh** tag, then tell users to uninstall the old app first
   (the new key cannot update in place).
4. Update `SHA256SUMS.txt` (the workflow does this automatically).

### Windows

1. Obtain the PFX (SignPath HSM, or a CA cert — `CERT-PATH.md`).
2. `base64 -w0 yourcert.pfx > pfx.b64` → secret `CSC_LINK`; password →
   `CSC_KEY_PASSWORD`.
3. Build a release on a fresh tag; the workflow re-stamps `sha512`/`size` in
   both updater feeds after signing, so auto-update keeps working.
4. Verify: `Get-AuthenticodeSignature dist\VELTRUVIA-Server-Setup.exe` reports
   `Status : Valid`.

### After any rotation

Update the expiry date in the table above, and run
`node scripts/check-cert-expiry.mjs --strict` once to confirm it reports the new
date.
