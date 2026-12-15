#!/usr/bin/env node
/**
 * Build-time generator for the static site.
 *
 * Reads the GitHub Releases API once and writes:
 *   site/changelog.json   machine-readable release list (tag, date, notes, assets)
 *   site/changelog.html   a static changelog page — works with JavaScript off
 *   site/checksums.json   the parsed SHA256SUMS.txt of the latest release
 *
 * Run before publishing the site:  node scripts/fetch-changelog.mjs
 *
 * Nothing is fetched at page-view time, so there are no rate limits and no
 * client keys. Checksums are copied from the release asset, never typed.
 */

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SITE = join(ROOT, "site");

const DEFAULT_REPO = "sakshibiradar022002-wq/oncoconnect1";
const API = "https://api.github.com";

// ── arguments ────────────────────────────────────────────────────────────────
function arg(name, fallback) {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : fallback;
}
const REPO = arg("repo", process.env.GITHUB_REPOSITORY || DEFAULT_REPO);
const ALLOW_STALE = process.argv.includes("--allow-stale");
const OUT_DIR = arg("out", SITE);

// ── helpers ──────────────────────────────────────────────────────────────────
const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ESC[c]);

function formatSize(bytes) {
  if (!bytes && bytes !== 0) return "";
  const mb = bytes / 1048576;
  if (mb >= 1) return `${mb.toFixed(1)} MB`;
  const kb = bytes / 1024;
  return kb >= 1 ? `${Math.round(kb)} KB` : `${bytes} B`;
}

function formatDate(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-GB", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
}

async function api(path, { raw = false } = {}) {
  const headers = {
    Accept: "application/vnd.github+json",
    "User-Agent": "veltruvia-site-build",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  // Optional: only used to raise the rate limit. Never logged.
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

  const res = await fetch(`${API}${path}`, { headers });
  if (!res.ok) {
    throw new Error(`GitHub API ${path} → HTTP ${res.status} ${res.statusText}`);
  }
  return raw ? res.text() : res.json();
}

/**
 * Release notes for a tag from the repo, if they exist.
 * RELEASE-NOTES-<version>.txt is written by hand for each release; the GitHub
 * release body is auto-generated from commits and says only "Full Changelog".
 */
async function localNotes(tag) {
  const bare = String(tag || "").replace(/^v/, "");
  for (const name of [`RELEASE-NOTES-${bare}.txt`, `RELEASE-NOTES-${tag}.txt`]) {
    try {
      const text = await readFile(join(ROOT, name), "utf8");
      if (text.trim()) return text;
    } catch {}
  }
  return null;
}

/** Minimal Markdown → HTML. Enough for release notes; escapes first. */
function mdToHtml(md) {
  const lines = String(md || "").replace(/\r\n?/g, "\n").split("\n");
  const out = [];
  let list = null; // "ul" | "ol"

  const inline = (text) => {
    let s = esc(text);
    s = s.replace(/`([^`]+)`/g, "<code>$1</code>");
    s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    s = s.replace(/(^|[\s(])\*([^*\n]+)\*/g, "$1<em>$2</em>");
    s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2">$1</a>');
    s = s.replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g, '$1<a href="$2">$2</a>');
    return s;
  };

  const closeList = () => {
    if (list) {
      out.push(`</${list}>`);
      list = null;
    }
  };

  for (const raw of lines) {
    const line = raw.trimEnd();
    if (!line.trim()) {
      closeList();
      continue;
    }
    const heading = line.match(/^(#{1,6})\s+(.*)$/);
    if (heading) {
      closeList();
      const level = Math.min(6, Math.max(3, heading[1].length + 2)); // keep page hierarchy below h2
      out.push(`<h${level}>${inline(heading[2])}</h${level}>`);
      continue;
    }
    const bullet = line.match(/^\s*[-*+]\s+(.*)$/);
    if (bullet) {
      if (list !== "ul") {
        closeList();
        out.push("<ul>");
        list = "ul";
      }
      out.push(`<li>${inline(bullet[1])}</li>`);
      continue;
    }
    const ordered = line.match(/^\s*\d+[.)]\s+(.*)$/);
    if (ordered) {
      if (list !== "ol") {
        closeList();
        out.push("<ol>");
        list = "ol";
      }
      out.push(`<li>${inline(ordered[1])}</li>`);
      continue;
    }
    if (/^\s*([-*_])\1{2,}\s*$/.test(line)) {
      closeList();
      continue; // horizontal rule: skipped, the card border already separates
    }
    closeList();
    out.push(`<p>${inline(line)}</p>`);
  }
  closeList();
  return out.join("\n");
}

async function writeAtomic(path, contents) {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, contents, "utf8");
}

// ── page template ────────────────────────────────────────────────────────────
const PAGE = ({ title, description, body }) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="icon" href="assets/brand/veltruvia-suite.jpg">
<link rel="stylesheet" href="assets/site.css">
</head>
<body>

<header class="site-header">
  <a class="brand" href="index.html"><span class="brand-mark"><img src="assets/brand/veltruvia-suite.jpg" alt=""></span> VELTRUVIA</a>
  <nav class="nav" aria-label="Main">
    <a href="index.html">Home</a>
    <a href="install.html">Install</a>
    <a href="android.html">Android</a>
    <a href="verify.html">Verify</a>
    <a href="changelog.html" aria-current="page">Changelog</a>
  </nav>
</header>

<main>
${body}
</main>

<footer class="site-footer">
  <div class="wrap">
    <span>VELTRUVIA · neuro-oncology EMR suite</span>
    <nav aria-label="Footer">
      <a href="index.html">Home</a>
      <a href="install.html">Install</a>
      <a href="android.html">Android</a>
      <a href="verify.html">Verify</a>
    </nav>
  </div>
</footer>

</body>
</html>
`;

// ── main ─────────────────────────────────────────────────────────────────────
async function main() {
  console.log(`Fetching releases for ${REPO}…`);
  const releases = await api(`/repos/${REPO}/releases?per_page=100`);

  const published = releases
    .filter((r) => !r.draft)
    .sort((a, b) => new Date(b.published_at || b.created_at) - new Date(a.published_at || a.created_at));

  if (!published.length) {
    throw new Error("The repository has no published releases yet — nothing to generate.");
  }

  const latest = published.find((r) => !r.prerelease) || published[0];
  console.log(`${published.length} published release(s); latest is ${latest.tag_name}.`);

  const record = await Promise.all(published.map(async (r) => ({
    tag: r.tag_name,
    name: r.name || r.tag_name,
    publishedAt: r.published_at,
    prerelease: Boolean(r.prerelease),
    url: r.html_url,
    // GitHub's body is auto-generated ("Full Changelog: …"), so prefer the
    // notes that ship in the repo: the site should say what changed.
    notes: (await localNotes(r.tag_name)) || r.body || "",
    assets: (r.assets || []).map((a) => ({
      name: a.name,
      size: a.size,
      sizeLabel: formatSize(a.size),
      downloads: a.download_count,
      url: a.browser_download_url,
      updatedAt: a.updated_at,
    })),
  })));

  await writeAtomic(join(OUT_DIR, "changelog.json"), JSON.stringify({ repo: REPO, generatedAt: new Date().toISOString(), releases: record }, null, 2) + "\n");

  // ── checksums from the latest release's SHA256SUMS.txt ──
  const sumsAsset = (latest.assets || []).find((a) => a.name === "SHA256SUMS.txt");
  let checksums = null;
  if (sumsAsset) {
    console.log("Reading SHA256SUMS.txt from the latest release…");
    const text = await fetch(sumsAsset.browser_download_url, { headers: { "User-Agent": "veltruvia-site-build" } }).then((r) => {
      if (!r.ok) throw new Error(`SHA256SUMS.txt → HTTP ${r.status}`);
      return r.text();
    });

    const byName = new Map((latest.assets || []).map((a) => [a.name, a]));
    const files = [];
    for (const line of text.replace(/\r\n?/g, "\n").split("\n")) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      // `<hash>  <name>` or `<hash> *<name>` (binary-mode marker)
      const m = trimmed.match(/^([0-9a-fA-F]{64})\s+\*?(.+)$/);
      if (!m) continue;
      const name = m[2].trim();
      const asset = byName.get(name);
      files.push({
        name,
        sha256: m[1].toLowerCase(),
        size: asset ? asset.size : null,
        sizeLabel: asset ? formatSize(asset.size) : "",
        url: asset ? asset.browser_download_url : null,
      });
    }
    if (!files.length) throw new Error("SHA256SUMS.txt was fetched but contained no parsable lines.");
    console.log(`${files.length} checksum(s) read.`);
    checksums = {
      repo: REPO,
      release: latest.tag_name,
      releasedAt: latest.published_at,
      source: sumsAsset.browser_download_url,
      generatedAt: new Date().toISOString(),
      files,
    };
    await writeAtomic(join(OUT_DIR, "checksums.json"), JSON.stringify(checksums, null, 2) + "\n");
  } else {
    console.warn("warning: the latest release has no SHA256SUMS.txt asset — site/checksums.json not updated.");
  }

  // ── changelog page ──
  const cards = record
    .map((r) => {
      const badges = [
        r.prerelease ? "pre-release" : null,
        r.tag === latest.tag_name ? "latest" : null,
      ].filter(Boolean);
      const assets = r.assets.length
        ? `<div class="assets"><ul>${r.assets
            .map(
              (a) =>
                `<li><a href="${esc(a.url)}">${esc(a.name)}${a.sizeLabel ? ` <span class="sz">${esc(a.sizeLabel)}</span>` : ""}</a></li>`
            )
            .join("")}</ul></div>`
        : "";
      return `<article class="release" id="${esc(r.tag)}">
  <h2>${esc(r.name)}</h2>
  <div class="rel-meta">${esc(r.tag)} · ${esc(formatDate(r.publishedAt))}${
        badges.length ? ` · ${badges.map(esc).join(" · ")}` : ""
      } · <a href="${esc(r.url)}">release page</a></div>
  <div class="rel-notes">${mdToHtml(r.notes) || "<p>No release notes for this tag.</p>"}</div>
  ${assets}
</article>`;
    })
    .join("\n");

  const body = `  <div class="narrow page-head">
    <h1>Changelog</h1>
    <p class="lead">Every published release, newest first. Notes and file lists are generated from the GitHub Releases API at build time, so this page cannot drift from what actually shipped.</p>
  </div>

  <div class="narrow">
${cards}
    <p class="small muted">Generated ${esc(formatDate(new Date().toISOString()))} from <a href="https://github.com/${esc(REPO)}/releases">${esc(REPO)}</a>.</p>
  </div>`;

  await writeAtomic(
    join(OUT_DIR, "changelog.html"),
    PAGE({
      title: "VELTRUVIA changelog",
      description: "Release history for the VELTRUVIA neuro-oncology EMR suite.",
      body,
    })
  );

  // Stamp the landing page's release label between its markers so the page can
  // never advertise a version the release list does not have.
  const indexPath = join(OUT_DIR, "index.html");
  try {
    const html = await readFile(indexPath, "utf8");
    const label = `${latest.tag_name} · ${formatDate(latest.published_at)}`;
    const stamped = html.replace(/<!--SITE_RELEASE-->[\s\S]*?<!--\/SITE_RELEASE-->/, `<!--SITE_RELEASE-->${esc(label)}<!--/SITE_RELEASE-->`);
    if (stamped !== html) {
      await writeAtomic(indexPath, stamped);
      console.log(`Stamped index.html with "${label}"`);
    }
  } catch {
    console.warn("warning: site/index.html not found — release label not stamped.");
  }

  console.log(`Wrote ${["changelog.html", "changelog.json", checksums ? "checksums.json" : null].filter(Boolean).join(", ")} to ${OUT_DIR}`);
  if (checksums) console.log(`Latest release ${checksums.release}: ${checksums.files.length} checksums.`);
}

main().catch(async (err) => {
  console.error(`error: ${err.message}`);
  if (ALLOW_STALE) {
    for (const f of ["changelog.html", "changelog.json", "checksums.json"]) {
      try {
        await readFile(join(OUT_DIR, f));
        console.warn(`--allow-stale: keeping the existing ${f}.`);
      } catch {
        console.warn(`--allow-stale: ${f} does not exist yet; the site will have a broken link.`);
      }
    }
    process.exit(0);
  }
  process.exit(1);
});
