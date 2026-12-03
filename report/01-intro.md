# How to read this

I'm writing this the way I keep my own notes: numbered, in order, no marketing voice, and where a number exists I say where the number came from. If something was not tested, it says "not tested" instead of sounding tested. That rule is the whole reason this project got as far as it did — every time I let a claim run ahead of the evidence, the app bit me within a week.

So this document is three things at once:

1. A full history — what I built, in what order, and why each version exists.
2. An inventory — every system, every measured number, every file that matters.
3. An honest status — what is done, what is half-done, and what I deliberately left open.

It covers the whole arc: the first HealthIO/OncoConnect line in August 2026, the reset into VELTRUVIA in September, every 2.x release, the cloud from Vercel and Render to a real Lightsail VM in Mumbai, and finally v2.7.1 — the release that is published, verified and live on the website.

**Since v2.7.1 the product moved to the 7.0.3 line.** The version number now matches
what the four desktop installers report, and the release itself is the hardening pass:
reset tokens stored encrypted, migration failures made fatal, versioned schema
migrations, thin clients with no bundled `src/`, argon2id with rehash-on-login, a PHI
key ring, an allowlist on every logged field, a restore drill that actually restores a
backup, and revocable image share links. Nothing in this report was rearranged to suit
the new number: the 2.x chapters are left as they were written, and the open items in
Part 8 carry the current state.

# The short version

If you only read one page, read this one.

- I started with a browser app holding patient data in `localStorage`, then rebuilt the back end so the data lived on a server, encrypted, behind real sessions and roles.
- That first real product shipped as **OncoConnect v1.0.0** on 31 August 2026: Node + Express + SQLite, AES-256-GCM for PHI, PBKDF2-SHA512 passwords, revocable sessions, RBAC, two installable PWAs, a Hardhat audit contract, and deploy paths for Vercel + Turso, Render, Fly.io and Railway.
- On 19 September 2026 I reset the delivery model: **VELTRUVIA v2.0.0**, four self-contained Electron apps (Server, Doctor, Patient, Lab) sharing one backend, one canonical source bundle, Windows installers, portable ZIPs and per-role Android apps.
- 2.0.x → 2.3 hardened it: Electron 35 with `node:sqlite`, QR phone pairing, LAN HTTPS, dosing safety, renal adjustments, waiting-room queue, ICS export.
- 2.4 and 2.5 were the trust release: every toast told the truth, every shared store got AES-256-GCM, sessions renewed themselves, Android reminders became real OS alarms.
- 2.6.x built the clinical surface that was missing — imaging with a DICOM viewer, 186 RxNorm CUI corrections, TOTP replay fix, hash-only chain anchoring — and then documented the one thing that cannot be undone: 1,008 audit events on Sepolia already carried 70 identifiers, including at least one live MRN.
- 2.6.9 was about weight and safety: the payload per app dropped from 87.9 MB to 39.3 MB, and the release job learned to refuse to publish without a green smoke test.
- **2.7.0** is the first release where a binary can prove the commit it was built from (`/health` reports `commit`, and the tag is checked against the version before packing), and it exists because the previous release run failed in two places I could only see through public check-run annotations.
- **2.7.1** answers a hostile read of that 2.7.0 report with four fixes rather than four paragraphs: browser sessions capped at 30 minutes idle / 12 hours absolute, a failed anchor turned into a 503 and a cron line, the anomaly scanner strict unless told otherwise, and an uncovered drug saying "not checked" instead of drawing a green pass.

The honest score I gave myself at 2.6.8 was **7.8 / 10**; 2.7.0 was plumbing and did not move it; **2.7.1 is 8.1 / 10**, because the parts that were only quiet became checkable. The other half of that sentence has not changed: it is genuinely good for one clinic and one operator, and not yet a regulated multi-tenant product.

# The numbers I can defend

These are measured from this checkout on 1 December 2026, not remembered.

| Measure | Value | Where it comes from |
|---|---|---|
| Commits in the history | 208 | `git log --oneline \| wc -l` |
| Commits since the published 2.6.8-r1 | 16 | `git log --oneline v2.6.8-r1..HEAD` |
| Diff for those 16 commits | 133 files, +5,447 / −474 | `git diff --shortstat` |
| Version tags | 12 local, 3 published since 2.6.9 | `git tag` |
| Server source | 54 files, 16,458 lines | `find … src -name '*.js'` |
| HTTP handlers | 211, across 24 route files | `grep 'router.\(get\|post\|put\|patch\|delete\)('` |
| Page JavaScript | 8,470 lines in 13 page modules | `public/js/page/*.js` |
| HTML pages | 2,766 lines | `public/*.html` |
| Root test files | 18 | `tests/*.test.mjs` |
| Environment variables read by code | 45 | `grep process.env` |
| Root governance docs | 2,928 lines of Markdown | `cat *.md` |
| Published assets on v2.7.1 | 13, with `SHA256SUMS.txt` | GitHub Releases API |
| Payload per desktop app (2.6.9+) | 39.3 MB, down from 87.9 MB | `npm run measure:size` |
| Root test suite | 139 / 139 | `npm test` at 2.7.1 |
| Bundle API suite | 36 / 36 | `npm test` in the bundle |
| Feature verification | 90 checks per app, 360 across four | `scripts/verify-app.mjs` |
| Production advisories | 2 high, 0 critical | `npm audit --omit=dev` |

# What v2.7.0 was, and what 2.7.1 changed

I want to be precise here, because "the last version" can sound like a feature release and neither of these two mostly is.

v2.7.0 contains the 2.6.9 work (smaller installs, safer publishing, the static site, the keystore lifecycle), plus the provenance stamp, plus the advisory patch, plus the four fixes that came out of the failed release run:

1. The packaged Server honours `PORT`, so the smoke test can boot it on the port it probes.
2. The smoke test no longer forces `NODE_ENV=production` on an install that has no `.env`, so it tests what a user actually gets.
3. The publish job passes `--repo` to `gh`, so it stops failing outside a git checkout.
4. Publish refuses to run at all unless the smoke job is green, and a red smoke now prints `::error::` annotations that can be read without admin access to the logs.

v2.7.1 is the release where that build report was read as an attack on itself. Half of the twenty findings were code, a quarter were decisions I cannot make in a patch, and the rest are money and people. The code half shipped:

1. **Sessions.** A browser session is 30 minutes idle and 12 hours absolute, and the idle path revokes the row so a replayed cookie stays dead. "Stay logged in" survives only for the desktop software (Electron user agent) and the native apps (`x-veltruvia-native`), which keep the 7-day sliding TTL. The login response now says which session the client got.
2. **Anchoring.** `GET /health/anchor` returns 503 on a failed send, a persistent head divergence past the grace window, or a chain that advanced with no successful anchor. `scripts/check-anchor-drift.mjs` turns that into a cron line. Anchoring still fails open, because a clinic should not stop working when Sepolia is unreachable — but the failure is now a number someone can see.
3. **The anomaly scan.** Strict is the default and `--no-strict` is the escape hatch, so a cron line cannot go mute by omission. The flag that had to be remembered is gone.
4. **Clinical honesty.** `dosage-check` returns `checked: false` plus a coverage block for a drug it does not know, and the CDS screen says "Not checked" in amber. `interactions` carries `{source, count, asOf, live: false}` so "no known interactions" stops reading as a guarantee.

No schema changed. No feature was removed. If 2.7.0 installs and runs for you, 2.7.1 installs the same way and reads the same data — it just logs you out of a browser faster, on purpose.
