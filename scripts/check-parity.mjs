#!/usr/bin/env node
// Verify that a running VELTRUVIA server was built from the expected commit.
//
//   node scripts/check-parity.mjs [url] [expectedCommit] [expectedVersion]
//
// Defaults: http://127.0.0.1:3000, the commit from GITHUB_SHA or
// src/build-info.json (falling back to git HEAD), and the version in the app's
// package.json. Retries, because a packaged app needs a moment to bind its port.
// Exit code 1 on any mismatch, so CI and a shell both notice.
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const appDir = join(root, 'VELTRUVIA Server', 'resources', 'app');

const url = (process.argv[2] || 'http://127.0.0.1:3000').replace(/\/+$/, '');
const expectedVersion =
  process.argv[4] || JSON.parse(readFileSync(join(appDir, 'package.json'), 'utf8')).version;

function defaultCommit() {
  if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA.trim();
  try {
    return JSON.parse(readFileSync(join(appDir, 'src', 'build-info.json'), 'utf8')).commit;
  } catch { /* not stamped */ }
  try {
    return execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
  } catch { /* not a git checkout */ }
  return null;
}
const expectedCommit = process.argv[3] || defaultCommit();

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let health = null;
for (let attempt = 0; attempt < 45; attempt++) {
  try {
    const res = await fetch(`${url}/health`, { signal: AbortSignal.timeout(3000) });
    if (res.ok) {
      health = await res.json();
      break;
    }
  } catch { /* server not up yet */ }
  await sleep(2000);
}

function fail(msg) {
  console.error(`✗ parity: ${msg}`);
  process.exit(1);
}

if (!health) fail(`${url}/health never answered (45 attempts)`);

console.log(`/health: ok=${health.ok} version=${health.version} commit=${health.commit}`);
if (!health.ok) fail('server reports ok=false');
if (expectedVersion && health.version !== expectedVersion) {
  fail(`version ${health.version} != expected ${expectedVersion}`);
}
if (!expectedCommit) fail('no expected commit (pass it, set GITHUB_SHA, or stamp build-info.json)');
if (health.commit !== expectedCommit) {
  fail(`commit ${String(health.commit).slice(0, 12)} != expected ${expectedCommit.slice(0, 12)}`);
}

console.log(`✓ parity: ${url} runs ${health.version} built from ${health.commit.slice(0, 7)}`);
