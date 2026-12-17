# Part 5 — The cloud story, from Vercel to a VM in Mumbai

## 5.1 Three hosting eras

The deployment model changed three times, and each change was a reaction to something the previous model could not do.

| Era | When | Shape | Why it ended |
|---|---|---|---|
| **Serverless / PaaS** | Aug 2026 (v1) | Vercel + Turso, Render blueprint, Fly.io, Railway | No local state, per-instance rate limits, data in someone else's database |
| **Quick tunnel** | Sep 2026 (v2.3) | Lightsail VM + `cloudflared` quick tunnel | URL rotated on restart, so nothing could be bookmarked |
| **Named host + TLS** | Sep 27 2026 → now | Lightsail + Caddy + Let's Encrypt + DuckDNS | It works; it is also a single point of failure (risk O3) |

## 5.2 The v1 cloud, and why it was the right start

v1 was built to deploy anywhere, and it did:

- **Vercel + Turso.** `vercel.json` routed everything through `api/index.js`; state lived in Turso's free cloud SQLite so the host needed no disk. Four env vars: `PHI_ENCRYPTION_KEY`, `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `JWT_SECRET`. PWAs installed straight from the `*.vercel.app` URL.
- **Render.** A blueprint (`render.yaml`) that ran the free plan, auto-generated `JWT_SECRET`, and pointed at Turso. Two variants existed: `render.yaml` and `render.yaml.ephemeral` (in-memory DB for previews).
- **Fly.io.** `fly launch`, a 1 GB volume, two secrets, `DB_PATH=/data/chemocure.db`.
- **Railway.** Deploy from repo, same env vars, a volume at `DB_PATH`.

The honest limitation, written into the v1 README: serverless means each instance rate-limits independently and there is no local file state. Both fine when all state is Turso. Neither fine for encrypted local stores, backups, a WAL, an HL7 listener, or a clinic LAN.

The Render blueprint came back to haunt the project. ZAP's API scan followed the `servers[]` entry in the shipped OpenAPI spec to `https://veltruvia-server.onrender.com`, which was live, public, sent no HSTS, and appeared in no architecture document, no subprocessor list and no control in the risk register. That is risk **S10**, and it is the clearest example in this project of why "advertised" and "managed" must be the same set. It was closed on 25 November: `servers[]` now lists only `/`, and the Render hostname answers 404 with `x-render-routing: no-server`. No VELTRUVIA app serves there, and nothing was left to suspend.

## 5.3 The production shape today

One VM. That is the whole architecture, and I would rather say it plainly than draw a diagram that implies redundancy.

| Piece | Detail |
|---|---|
| Provider | AWS Lightsail, **Mumbai, ap-south-1a** |
| Instance | `veltruvia-prod`, Ubuntu 24.04 LTS, $7/mo — 2 vCPU, 1 GB RAM, 40 GB SSD, 1 TB transfer |
| Why that region | AWS's BAA covers it, and latency to Indian phones is ~5–30 ms |
| Service | `veltruvia.service` (systemd, enabled) → app on `127.0.0.1:3000` |
| TLS | Caddy 2.6.2 (systemd `caddy`), `your-server.example → reverse_proxy 127.0.0.1:3000`, Let's Encrypt automatic |
| DNS | DuckDNS free subdomain — **`https://your-server.example`** is the canonical address |
| Tunnel (earlier) | `veltruvia-tunnel.service` running a `cloudflared` quick tunnel, e.g. `https://rapids-shown-strictly-suggestion.trycloudflare.com` — rotates on restart, which is why it was replaced |
| Errors | Sentry live, `veltruvia@gmail.com` owns it |
| Uptime | Healthchecks.io dead-man's switch, pinged by cron every 5 minutes **only while the service answers** |
| Backups | Nightly `VACUUM INTO` + tar at 02:15 UTC (keep 14), daily offsite pull (keep 30), encrypted second copy with a SHA-256 manifest, key held off-box |
| Access | SSH 22 only (plus 80/443 for Caddy) opened in the Lightsail firewall |
| Cost | ~$7/month compute, DuckDNS free, Let's Encrypt free, Healthchecks free tier, Sentry free tier |

Cost guardrails are documented too, because a $7 plan on a free-tier AWS account has a hard ceiling: the $12 plan was rejected by the Free plan cap (`CreateInstances` error), so the $7 plan is not a preference, it is the maximum available. That is worth writing down before someone "upgrades" the instance and takes production down.

## 5.4 What the self-hosted model bought

1. **Data residency.** The database file is on a disk the operator controls, in a region with a signed BAA available.
2. **Encrypted local stores.** The JSON stores, the WAL, the backups, the imaging directory — all of it only makes sense with a real filesystem.
3. **HL7.** The MLLP listener needs a TCP port. Serverless cannot host one.
4. **LAN mode.** A clinic with no internet can run the Server on a PC and point the other three apps at it.
5. **Cost.** $7/month versus a managed database plus a container host.

It also bought every problem in the availability section: one VM, one operator, no warm standby, RPO ≤ 24 h, RTO 4–8 h. Those are written down in `SUPPORT-POLICY.md` and the risk register as accepted, not hidden.

## 5.5 The second deployment path: GCP and Docker

Not everything went to AWS, and both alternatives are kept because they are genuinely useful:

- **`Dockerfile` + `docker-compose.yml`.** Single service, image `veltruvia-server:2.7.0`, `env_file: .env`, `HOST=0.0.0.0`, `PORT=3000`, `DB_PATH=/data/chemocure.db`, volume `./data:/data`, port published on **loopback only** (`127.0.0.1:3000:3000`) so the app cannot be reached around the reverse proxy, `no-new-privileges`, and a healthcheck that calls `/health` every 30 s.
  - Known limitation, stated in the README: the container serves the Server bundle only. The four Electron apps are not containerised.
- **`DEPLOY-GCP.md`.** A smaller path for running the Server on a GCP VM with the same env contract.

Both exist so that a pilot clinic is not locked into one cloud for a $7 server.

## 5.6 The third deployment: the static site

The public site under `site/` deliberately has no backend:

- Landing, install guide, Android page, verify page, changelog, 404.
- No API, no runtime third-party calls, no analytics.
- Works with JavaScript off, except the in-browser checksum tool.
- The changelog and the checksum table are generated at build time from the GitHub Releases API and the release's `SHA256SUMS.txt`.
- The 404 is a real 404 through `_worker.js`, because a static host that answers 200 for everything is a bad look on a page that talks about verification.

This is the piece that lets a buyer verify a download without trusting the marketing page: open `verify.html`, paste the file, get a SHA-256, compare it with the value the release itself publishes.

## 5.7 GitHub as infrastructure

The repository is not just where the code lives; it is the distribution and trust layer:

- **GitHub Actions** builds four Windows apps, two signed APKs and the provenance stamp on every release, on Windows and Ubuntu runners. I do not build production artifacts on my own machine.
- **GitHub Releases** is the CDN. Downloads are served from `releases/latest/download/<name>`, which is why the site can link a stable URL and still always serve the newest release.
- **`SHA256SUMS.txt`** is generated from the artifacts and published with them, and the site's checksum table reads that file instead of a hardcoded list.
- **`latest.yml` / `latest-doctor.yml`** are the auto-update feeds; splitting them per app is what stopped Doctor offering Server's update.
- **Secrets** live in repository settings, never in the tree. That includes the Android keystore password and the signing material; the `.keystore-pass` file in this workspace is git-ignored and is not part of the release.

The failure mode of this arrangement is exactly what happened on 30 November: a pipeline can fail in a way that is invisible to someone without admin rights. Hence annotations, and hence `publish` refusing to run without a green smoke.

## 5.8 Connectivity for real clinics

Three guides exist because "just open the port" is not an answer:

- **`CONNECT-ANYWHERE.md`** — the free cloud-tunnel route (rated A+ in the doc), one-scan QR pairing, and the trade-offs of a rotating quick-tunnel URL.
- **`TLS-LAN.md`** — running Caddy (or a sidecar) on the clinic LAN so phones get HTTPS, which camera, clipboard and push APIs require. Also documents the Wi-Fi step for each phone: WPA2/WPA3, not open, not WEP.
- **`MULTI-CLINIC-PLAYBOOK.md`** — what changes when it is not one clinic: separate Server instances, separate keys, separate backups, and why "just add another tenant" is not a config flag in this build.

## 5.9 What I would change about the cloud setup

In order, if I had a month:

1. **A named Cloudflare tunnel or a stable elastic IP** — the DuckDNS + Caddy path works, but DNS and certificate renewal are two moving parts where one would do.
2. **A warm standby.** `STANDBY-RUNBOOK.md` is written. Lightsail automatic snapshots are now enabled (confirmed 2026-12-17: daily at 17:00 UTC, 7 kept), which shortens recovery to about 1 h. A warm standby is still not built; RTO 4–8 h is honest for one clinic and unacceptable for ten.
3. **The database key in a KMS or HSM.** Today the PHI key lives in `.env` on the same host as the database. That is accepted risk S2, and it is the single largest architectural compromise in the build.
4. **Container in production.** The compose file exists and is not what production runs. Production runs systemd + a checkout, which makes "deployed" and "in the repo" two claims that must be checked separately — and §3.9 explains why that is dangerous.
