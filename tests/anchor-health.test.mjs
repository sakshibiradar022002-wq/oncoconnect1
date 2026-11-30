// The anchor health verdict (2.7.1): a failed send has to become a 503, and a
// deployment with anchoring switched off must never page anyone.
// The singleton is mutated in place and restored, which is safe because every
// test file runs in its own process.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const { default: blockchain } = await import(
  resolve(ROOT, 'VELTRUVIA Server/resources/app/src/blockchain/index.js')
);

const snapshot = {
  backend: blockchain.backend,
  connected: blockchain.connected,
  contract: blockchain.contract,
  anchorStats: blockchain.anchorStats,
};
after(() => Object.assign(blockchain, snapshot));

function anchored(stats, contract = { latestChainHash: async () => 'abc123' }) {
  blockchain.backend = 'local';
  blockchain.connected = true;
  blockchain.contract = contract;
  blockchain.anchorStats = { sent: 7, failed: 0, lastSuccessAt: new Date().toISOString(), lastError: null, ...stats };
}

test('anchoring switched off reports healthy and says why', async () => {
  blockchain.backend = 'file';
  blockchain.connected = true;
  blockchain.contract = null;
  blockchain.anchorStats = { sent: 0, failed: 0 };

  const h = await blockchain.anchorHealth();
  assert.equal(h.ok, true, 'a clinic without anchoring must not page anyone');
  assert.equal(h.mode, 'local-chain-only');
  assert.match(h.note, /source of truth/);
});

test('a failed anchor send is unhealthy even when nothing has diverged', async () => {
  anchored({ failed: 2, lastError: 'insufficient funds for gas' });

  const h = await blockchain.anchorHealth();
  assert.equal(h.ok, false);
  assert.equal(h.mode, 'anchored');
  assert.ok(h.reasons.some(r => /2 anchor sends failed/.test(r)), JSON.stringify(h.reasons));
  assert.ok(h.reasons.some(r => /insufficient funds/.test(r)));
});

test('an unreadable chain head is unhealthy, not silently "fine"', async () => {
  anchored({}, { latestChainHash: async () => { throw new Error('could not detect network'); } });

  const h = await blockchain.anchorHealth();
  assert.equal(h.ok, false);
  assert.ok(h.reasons.some(r => /on-chain read failed: could not detect network/.test(r)), JSON.stringify(h.reasons));
});

test('check-anchor-drift.mjs exits 1 on a 503 and 0 on 200', async () => {
  let status = 503;
  let body = { ok: false, mode: 'anchored', reasons: ['2 anchor sends failed'] };
  const srv = createServer((req, res) => {
    res.writeHead(status, { 'content-type': 'application/json' });
    res.end(JSON.stringify(body));
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${srv.address().port}`;

  const run = () => new Promise(done => {
    const p = spawn(process.execPath, [resolve(ROOT, 'scripts/check-anchor-drift.mjs'), '--url', url], { cwd: ROOT });
    let out = '';
    p.stdout.on('data', d => { out += d; });
    p.stderr.on('data', d => { out += d; });
    p.on('close', code => done({ code, out }));
  });

  try {
    const bad = await run();
    assert.equal(bad.code, 1, bad.out);
    assert.match(bad.out, /UNHEALTHY/);
    assert.match(bad.out, /2 anchor sends failed/, 'the reason reaches the operator');

    status = 200;
    body = { ok: true, mode: 'anchored', sent: 7, failed: 0 };
    const good = await run();
    assert.equal(good.code, 0, good.out);
    assert.match(good.out, /\[anchor\] ok/);
  } finally {
    srv.close();
  }
});

test('the script fails loudly when the server is unreachable', () => {
  return new Promise(done => {
    const p = spawn(process.execPath, [resolve(ROOT, 'scripts/check-anchor-drift.mjs'), '--url', 'http://127.0.0.1:9'], { cwd: ROOT });
    let err = '';
    p.stderr.on('data', d => { err += d; });
    p.on('close', code => {
      assert.equal(code, 1);
      assert.match(err, /unreachable/);
      done();
    });
  });
});
