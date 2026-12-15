#!/usr/bin/env node
// Stamp build provenance into the packaged app.
//
// The release pipeline runs this before electron-builder packs, so the asar
// carries src/build-info.json next to app.js. /health then reports `commit`,
// which makes "this binary was built from <commit>" checkable instead of merely
// claimed — see scripts/check-parity.mjs.
//
//   node scripts/write-build-info.mjs
//   RELEASE_TAG=v2.6.9 node scripts/write-build-info.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const appDir = join(root, 'VELTRUVIA Server', 'resources', 'app');
const outFile = join(appDir, 'src', 'build-info.json');

function git(args) {
  return execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
}

let commit = process.env.GITHUB_SHA?.trim() || null;
if (!commit) {
  try { commit = git(['rev-parse', 'HEAD']); } catch { /* not a git checkout */ }
}
if (!commit) {
  console.error('write-build-info: no commit available (set GITHUB_SHA or run inside a git checkout)');
  process.exit(1);
}

const version = JSON.parse(readFileSync(join(appDir, 'package.json'), 'utf8')).version;
const tag = process.env.RELEASE_TAG?.trim() || null;

// A tag that disagrees with the package version is how a release ends up named
// v2.7.0 while every binary inside it reports 2.6.9. Refuse to stamp that.
if (tag) {
  const fromTag = tag.replace(/^v/, '').replace(/-r\d+$/, '');
  if (fromTag !== version) {
    console.error(
      `write-build-info: tag ${tag} implies version ${fromTag}, but the app is ${version} — bump the version first.`
    );
    process.exit(1);
  }
}

let dirty = null;
try { dirty = git(['status', '--porcelain']).length > 0; } catch { /* ignore */ }

const info = {
  commit,
  short: commit.slice(0, 7),
  tag,
  version,
  builtAt: new Date().toISOString(),
  dirty,
};
writeFileSync(outFile, JSON.stringify(info, null, 2) + '\n');
console.log(`stamped src/build-info.json: ${info.short}${tag ? ` (${tag})` : ''} v${version}`);
