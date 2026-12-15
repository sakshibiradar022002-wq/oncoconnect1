// Phase 5 exit criterion, asserted rather than assumed:
// the server makes no outbound RPC calls and carries no blockchain-client code.
//
// This is a static source scan (no database, no network, no dependencies), so
// it runs in CI even before `npm install`. It fails if anyone re-introduces
// an anchor client, an RPC endpoint, or the key that drove one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const SRC = resolve('VELTRUVIA Server/resources/app/src');

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) walk(p, out);
    else if (/\.(js|mjs|cjs)$/.test(name)) out.push(p);
  }
  return out;
}

const files = walk(SRC);

test('no blockchain client library is imported', () => {
  const offenders = files.filter(f => {
    const src = readFileSync(f, 'utf8');
    return /from\s+['"]ethers['"]|require\(\s*['"]ethers['"]\s*\)/.test(src);
  });
  assert.deepEqual(offenders, [], `files import ethers: ${offenders.join(', ')}`);
});

test('no outbound JSON-RPC / anchor endpoints in source', () => {
  const patterns = [
    /ethereum-sepolia/i,
    /SEPOLIA_RPC/i,
    /\binfura\b/i,
    /\balchemy\b/i,
    /eth_sendRawTransaction/i,
    /ANCHOR_PRIVATE_KEY/,
    /BLOCKCHAIN_MODE/,
  ];
  const offenders = [];
  for (const f of files) {
    const src = readFileSync(f, 'utf8');
    for (const re of patterns) if (re.test(src)) offenders.push(`${f} :: ${re}`);
  }
  assert.deepEqual(offenders, [], `outbound-RPC references found:\n${offenders.join('\n')}`);
});

test('the audit chain is the local file chain, not a network client', async () => {
  const mod = await import('../VELTRUVIA Server/resources/app/src/blockchain/index.js');
  const stats = await mod.default.getStats();
  assert.equal(stats.backend, 'file');
  assert.equal(stats.network, 'veltruvia-local-file');
  assert.equal(typeof stats.chainValid, 'boolean');
});
