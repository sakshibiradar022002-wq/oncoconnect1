// ═══════════════════════════════════════════════════════════════════
// AUDIT-CHAIN API — the endpoints the two chain pages already call
// ═══════════════════════════════════════════════════════════════════
// blockchain.html and verify.html have always fetched /api/blockchain/*
// and nothing served it, so both pages reported "failed to reach the
// server". The chain is the local file chain in src/blockchain — hash
// linked, offline, no RPC.
//
// These routes expose metadata and hashes only. A block's `data` never
// leaves the server: it carries the audit action, actor and target, and
// verify.html is a public page.

import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import blockchain from '../blockchain/index.js';

export const blockchainRouter = Router();

// Public pages poll every 10 seconds; this is a ceiling, not a target.
const chainLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
});

const publicBlock = b => ({
  index: b.index,
  timestamp: b.timestamp,
  type: b.data?.type || 'audit',
  action: b.data?.action || null,
  previousHash: b.previousHash,
  hash: b.hash,
  app: b.app,
});

// ── GET /api/blockchain/status ─────────────────────────────────────
// Shape matches what blockchain-1-app.js reads: { blockchain: {...} }
blockchainRouter.get('/status', chainLimiter, async (req, res) => {
  try {
    const stats = await blockchain.getStats();
    res.json({ blockchain: stats });
  } catch (err) {
    res.status(503).json({ error: 'Chain unavailable', detail: err.message });
  }
});

// ── GET /api/blockchain/blocks?limit=200 ───────────────────────────
// Newest `limit` blocks, redacted. Verify the links in the browser.
blockchainRouter.get('/blocks', chainLimiter, async (req, res) => {
  try {
    const asked = parseInt(req.query.limit ?? '200', 10);
    const limit = Math.min(Math.max(Number.isFinite(asked) ? asked : 200, 1), 1000);
    const chain = await blockchain.snapshot();
    res.json({
      ok: true,
      blocks: chain.slice(-limit).map(publicBlock),
      totalBlocks: chain.length,
    });
  } catch (err) {
    res.status(503).json({ error: 'Chain unavailable', detail: err.message });
  }
});

// ── POST /api/blockchain/verify ────────────────────────────────────
// The page sends a 64-character block hash in `record`. Look it up and
// say whether this chain contains it. Header counts are not echoed.
blockchainRouter.post('/verify', chainLimiter, async (req, res) => {
  const hash = String(req.body?.record ?? req.body?.hash ?? '').trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(hash)) {
    return res.status(400).json({ error: 'Send a 64-character block hash in "record"' });
  }
  try {
    const chain = await blockchain.snapshot();
    const block = chain.find(b => String(b.hash).toLowerCase() === hash);
    const verification = block
      ? {
          verified: true,
          recordHash: block.hash,
          entryCount: 1,
          onChain: {
            action: block.data?.action || block.data?.type || 'audit',
            timestamp: block.timestamp,
            blockIndex: block.index,
          },
        }
      : {
          verified: false,
          recordHash: hash,
          entryCount: 0,
          error: 'No block in this chain has that hash',
        };
    res.json({ ok: true, verification });
  } catch (err) {
    res.status(503).json({ error: 'Chain unavailable', detail: err.message });
  }
});
