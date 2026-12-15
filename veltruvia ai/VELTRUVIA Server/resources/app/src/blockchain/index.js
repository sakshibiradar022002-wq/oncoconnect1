/**
 * VELTRUVIA Blockchain — local hash-chained audit log only.
 *
 * Phase 5 retired all outbound anchoring (Sepolia client, RPC config, anchor
 * key, Hardhat contract, write path). What remains is the local file chain:
 * a tamper-evident, hash-linked audit log stored in data/chain.json. This is
 * what an auditor actually needs and it works fully offline.
 *
 * No outbound RPC calls are made. No network dependencies.
 */

import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, renameSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from '../config.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

// ── Shared file chain ──────────────────────────────────────────────
function chainFilePath() {
  const dir = config.dbPath ? dirname(config.dbPath) : join(process.cwd(), 'data');
  try { mkdirSync(dir, { recursive: true }); } catch {}
  return join(dir, 'chain.json');
}

function calculateHash(block) {
  const { index, timestamp, data, previousHash } = block;
  return createHash('sha256').update(`${index}${timestamp}${JSON.stringify(data)}${previousHash}`).digest('hex');
}

function readChain() {
  try {
    const file = chainFilePath();
    if (existsSync(file)) {
      const data = JSON.parse(readFileSync(file, 'utf8'));
      if (Array.isArray(data.chain) && data.chain.length > 0) return data.chain;
    }
  } catch { /* unreadable — treated as empty */ }
  return null;
}

function writeChain(chain) {
  try {
    const file = chainFilePath();
    const tmp = `${file}.tmp-${process.pid}`;
    writeFileSync(tmp, JSON.stringify({ chain }, null, 2));
    renameSync(tmp, file);
    return true;
  } catch {
    return false;
  }
}

function fileAppend(data, app = 'server') {
  const file = chainFilePath();
  let chain = readChain();
  if (!chain) {
    // Never silently overwrite a chain file that exists but can't be read
    // (corrupt/empty/truncated). Quarantine it so the reset is visible and
    // reversible, and log loudly instead of creating a fresh genesis quietly.
    if (existsSync(file)) {
      const quarantine = `${file}.corrupt-${new Date().toISOString().replace(/[:.]/g, '-')}`;
      try {
        renameSync(file, quarantine);
        console.warn(`[blockchain] ⚠ chain.json present but unreadable/empty — quarantined to ${quarantine}`);
      } catch (e) {
        console.warn(`[blockchain] ⚠ chain.json present but unreadable/empty and could not be quarantined: ${e.message}`);
      }
    } else {
      console.warn('[blockchain] ⚠ chain.json absent — creating a new genesis chain');
    }
    const genesis = {
      index: 0,
      timestamp: new Date().toISOString(),
      data: { type: 'genesis', message: 'VELTRUVIA Blockchain Initialized' },
      previousHash: '0'.repeat(64),
      hash: '',
      app: 'system',
    };
    genesis.hash = calculateHash(genesis);
    chain = [genesis];
  }
  const prev = chain[chain.length - 1];
  const block = {
    index: prev.index + 1,
    timestamp: new Date().toISOString(),
    data,
    previousHash: prev.hash,
    hash: '',
    app,
  };
  block.hash = calculateHash(block);
  chain.push(block);
  return writeChain(chain) ? block : null;
}

function fileVerify() {
  const chain = readChain() || [];
  for (let i = 1; i < chain.length; i++) {
    if (chain[i].hash !== calculateHash(chain[i])) return { valid: false, error: `Block ${i} hash mismatch` };
    if (chain[i].previousHash !== chain[i - 1].hash) return { valid: false, error: `Block ${i} previous hash mismatch` };
  }
  return { valid: true, chainLength: chain.length };
}

class BlockchainAudit {
  constructor() {
    this.connected = true;
    this.backend = 'file';
  }

  _ensureBackend() {
    // Always connected — file chain is always available.
    this.connected = true;
    this.backend = 'file';
  }

  async connect() {
    this.connected = true;
    this.backend = 'file';
    const chain = readChain() || [];
    console.log(`[blockchain] ✅ File chain active (${chain.length} blocks) at ${chainFilePath()}`);
    return true;
  }

  hashRecord(record) {
    const data = typeof record === 'string' ? record : JSON.stringify(record);
    return createHash('sha256').update(data).digest('hex');
  }

  async recordAudit({ record, action, targetId, actorId }) {
    this._ensureBackend();
    const block = fileAppend({
      type: 'audit',
      action,
      details: { record, targetId, actorId },
    }, 'server');
    if (!block) {
      console.error('[blockchain] Failed to append audit block');
      return null;
    }
    return {
      txHash: block.hash,
      blockNumber: block.index,
      recordHash: this.hashRecord(record),
      timestamp: block.timestamp,
      backend: 'file',
    };
  }

  async verifyRecord(record) {
    this._ensureBackend();
    const recordHash = this.hashRecord(record);
    const chain = readChain() || [];
    const recordJson = JSON.stringify(record ?? null);
    const matches = chain.filter(b => {
      const d = b.data || {};
      const candidate = d.details?.record ?? d.record ?? null;
      return JSON.stringify(candidate) === recordJson;
    });
    if (matches.length > 0) {
      const first = matches[0];
      return {
        verified: true,
        recordHash,
        entryCount: matches.length,
        onChain: {
          action: first.data.action || first.data.type,
          targetId: first.data.details?.targetId ?? null,
          timestamp: first.timestamp,
          blockIndex: first.index,
          app: first.app,
        }
      };
    }
    return { verified: false, recordHash, error: 'Record not found in blockchain' };
  }

  async snapshot() {
    this._ensureBackend();
    const chain = readChain();
    if (chain && chain.length) return chain;
    return [];
  }

  async getStats() {
    this._ensureBackend();
    const chain = readChain() || [];
    const types = {};
    const apps = {};
    for (const b of chain) {
      if (b.data) {
        types[b.data.type] = (types[b.data.type] || 0) + 1;
        apps[b.app] = (apps[b.app] || 0) + 1;
      }
    }
    return {
      connected: true,
      backend: 'file',
      entryCount: Math.max(0, chain.length - 1),
      totalBlocks: chain.length,
      latestChainHash: chain.length ? chain[chain.length - 1].hash : null,
      chainValid: fileVerify().valid,
      recordsByType: types,
      recordsByApp: apps,
      chainFile: chainFilePath(),
      network: 'veltruvia-local-file',
      chainId: 'local',
    };
  }
}

const blockchain = new BlockchainAudit();

export default blockchain;
export { BlockchainAudit };
