// ═══════════════════════════════════════════════════════════════════════
// IMAGING — patient image upload, gallery, profile picture and time-limited
// sharing.
//
// Design notes (mirrors routes/enhancements.js attachments, deliberately):
//   • Uploads are RAW-BODY (no multer): the client sends the image bytes as
//     the request body with x-filename / Content-Type headers.
//   • Files live OUTSIDE the web root under data/images and are only
//     reachable through authenticated routes (or a time-limited share token).
//   • Metadata is stored encrypted (PHI key) in kv_store as `img_<id>`, so
//     a stolen DB file leaks no patient names, MRNs or filenames.
//   • Every byte read is verified against the SHA-256 recorded at upload.
//   • Sharing returns an opaque token; the public route serves ONLY bytes —
//     never the MRN, patient name or original filename.
// ═══════════════════════════════════════════════════════════════════════
import { Router } from 'express';
import { z } from 'zod';
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync, readFileSync, existsSync, unlinkSync, statSync } from 'node:fs';
import { join, dirname as _dirname, extname } from 'node:path';
import { db, writeAudit } from '../db/index.js';
import { encryptPHI, decryptPHI, randomToken } from '../crypto.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/validate.js';
import { canAccessMrn } from './enhancements.js';

export const imagesRouter = Router();

const DATA_DIR = _dirname(process.env.DB_PATH || './data/veltruvia.db');
const IMAGE_DIR = join(DATA_DIR, 'images');
try { mkdirSync(IMAGE_DIR, { recursive: true }); } catch {}

const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB per image
const ALLOWED_EXT = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.bmp', '.dcm']);
const MIME_BY_EXT = {
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.gif': 'image/gif', '.webp': 'image/webp', '.bmp': 'image/bmp',
  '.dcm': 'application/dicom',
};
const DEFAULT_SHARE_DAYS = 7;
const MAX_SHARE_DAYS = 30;

// ── Storage helpers ───────────────────────────────────────────────
async function readMeta(id) {
  const row = await db.prepare('SELECT owner_id, v_enc FROM kv_store WHERE k = ?').get('img_' + id);
  if (!row) return null;
  try { return JSON.parse(decryptPHI(row.v_enc)); } catch { return null; }
}

async function writeMeta(meta) {
  const v = encryptPHI(JSON.stringify(meta));
  const existing = await db.prepare('SELECT k FROM kv_store WHERE k = ?').get('img_' + meta.id);
  if (existing) {
    await db.prepare('UPDATE kv_store SET v_enc = ?, updated_at = datetime(\'now\') WHERE k = ?')
      .run(v, 'img_' + meta.id);
  } else {
    await db.prepare('INSERT INTO kv_store (owner_id, k, v_enc, updated_at) VALUES (?, ?, ?, datetime(\'now\'))')
      .run(meta.uploadedBy, 'img_' + meta.id, v);
  }
}

function filePath(meta) { return join(IMAGE_DIR, meta.id + meta.ext); }

// ── MRN index ─────────────────────────────────────────────────────
// Without it every gallery/profile request decrypted every image record in
// the database. The index is one small encrypted row per MRN
// (`imidx_<mrn>` → { ids: [...] }) and is rebuilt from a full scan whenever
// it is missing or stale, so no migration step is required.
const INDEX_PREFIX = 'imidx_';
const indexKey = (mrn) => INDEX_PREFIX + mrn;

async function readIndex(mrn) {
  const row = await db.prepare('SELECT v_enc FROM kv_store WHERE k = ?').get(indexKey(mrn));
  if (!row) return null;
  try {
    const v = JSON.parse(decryptPHI(row.v_enc));
    return Array.isArray(v?.ids) ? v.ids.filter((id) => typeof id === 'string') : null;
  } catch { return null; }
}

async function writeIndex(mrn, ids, owner) {
  const v = encryptPHI(JSON.stringify({ ids, updatedAt: new Date().toISOString() }));
  const existing = await db.prepare('SELECT k FROM kv_store WHERE k = ?').get(indexKey(mrn));
  if (existing) {
    await db.prepare("UPDATE kv_store SET v_enc = ?, updated_at = datetime('now') WHERE k = ?")
      .run(v, indexKey(mrn));
  } else {
    await db.prepare("INSERT INTO kv_store (owner_id, k, v_enc, updated_at) VALUES (?, ?, ?, datetime('now'))")
      .run(owner || 'system', indexKey(mrn), v);
  }
}

async function addToIndex(meta) {
  const ids = (await readIndex(meta.mrn)) || [];
  if (ids.includes(meta.id)) return;
  ids.push(meta.id);
  await writeIndex(meta.mrn, ids, meta.uploadedBy);
}

async function removeFromIndex(meta) {
  const ids = await readIndex(meta.mrn);
  if (!ids || !ids.includes(meta.id)) return;
  const next = ids.filter((id) => id !== meta.id);
  if (next.length) await writeIndex(meta.mrn, next, meta.uploadedBy);
  else await db.prepare('DELETE FROM kv_store WHERE k = ?').run(indexKey(meta.mrn));
}

/** Full scan — only used to build/repair an index. */
async function scanMrn(mrn) {
  const rows = await db.prepare("SELECT v_enc FROM kv_store WHERE k LIKE 'img_%'").all();
  const metas = [];
  for (const r of rows) {
    let m;
    try { m = JSON.parse(decryptPHI(r.v_enc)); } catch { continue; }
    if (m?.mrn === mrn && m.id) metas.push(m);
  }
  metas.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  return metas;
}

/** Index-first lookup; self-heals a missing or stale index. */
async function listMrnImages(mrn, owner) {
  const ids = await readIndex(mrn);
  if (ids) {
    const metas = [];
    let stale = false;
    for (const id of ids) {
      const m = await readMeta(id);
      if (!m || m.mrn !== mrn) { stale = true; continue; }
      metas.push(m);
    }
    if (!stale) return metas.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  }
  const metas = await scanMrn(mrn);
  try { await writeIndex(mrn, metas.map((m) => m.id), owner || metas[0]?.uploadedBy || 'system'); } catch {}
  return metas;
}

// ── Share-token index ─────────────────────────────────────────────
// `imgshare_<sha256(token)>` → encrypted { imageId, mrn, expiresAt }.
// Keying by the hash means the database never stores a usable bearer token in
// plaintext, and the public route resolves a token with one indexed row read
// instead of decrypting every image record on each unauthenticated request.
// Deleting the row is revocation.
const SHARE_PREFIX = 'imgshare_';
const shareKey = (token) => SHARE_PREFIX + createHash('sha256').update(String(token)).digest('hex');

async function writeShareIndex(token, meta) {
  const rec = { imageId: meta.id, mrn: meta.mrn, expiresAt: meta.share.expiresAt, createdBy: meta.share.createdBy };
  const v = encryptPHI(JSON.stringify(rec));
  const existing = await db.prepare('SELECT k FROM kv_store WHERE k = ?').get(shareKey(token));
  if (existing) {
    await db.prepare("UPDATE kv_store SET v_enc = ?, updated_at = datetime('now') WHERE k = ?")
      .run(v, shareKey(token));
  } else {
    await db.prepare("INSERT INTO kv_store (owner_id, k, v_enc, updated_at) VALUES ('system', ?, ?, datetime('now'))")
      .run(shareKey(token), v);
  }
}

async function readShareIndex(token) {
  const row = await db.prepare('SELECT v_enc FROM kv_store WHERE k = ?').get(shareKey(token));
  if (!row) return null;
  try { return JSON.parse(decryptPHI(row.v_enc)); } catch { return null; }
}

async function deleteShareIndex(token) {
  if (!token) return;
  await db.prepare('DELETE FROM kv_store WHERE k = ?').run(shareKey(token));
}

// Public shape — never expose the on-disk filename or share token in listings.
function publicMeta(m) {
  return {
    id: m.id,
    mrn: m.mrn,
    originalName: m.originalName,
    mimeType: m.mimeType,
    sizeBytes: m.sizeBytes,
    width: m.width ?? null,
    height: m.height ?? null,
    capturedAt: m.capturedAt ?? null,
    note: m.note ?? '',
    url: `/api/images/${m.id}/file`,
    createdAt: m.createdAt,
    sharedUntil: m.share?.expiresAt && Date.parse(m.share.expiresAt) > Date.now()
      ? m.share.expiresAt : null,
  };
}

function sniffImageExt(buf, declared) {
  const declaredExt = String(declared || '').toLowerCase();
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return '.png';
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return '.jpg';
  if (buf.length >= 6 && buf.subarray(0, 3).toString('latin1') === 'GIF') return '.gif';
  if (buf.length >= 12 && buf.subarray(0, 4).toString('latin1') === 'RIFF'
      && buf.subarray(8, 12).toString('latin1') === 'WEBP') return '.webp';
  if (buf.length >= 2 && buf.subarray(0, 2).toString('latin1') === 'BM') return '.bmp';
  if (buf.length >= 132 && buf.subarray(128, 132).toString('latin1') === 'DICM') return '.dcm';
  return ALLOWED_EXT.has(declaredExt) ? declaredExt : null;
}

function sendBytes(res, buf, mimeType, filename, { inline = true } = {}) {
  res.setHeader('Content-Type', mimeType);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  // Header-injection guard: quotes, backslashes, CR/LF and control chars out.
  const safeName = String(filename || 'image').replace(/[^\w.\- ()]/g, '_').slice(0, 120);
  res.setHeader('Content-Disposition', `${inline ? 'inline' : 'attachment'}; filename="${safeName}"`);
  res.setHeader('Cache-Control', 'private, no-store');
  res.send(buf);
}

/** Resolve a stored image for `id` and enforce chart access. */
async function loadAuthorized(req, res) {
  const meta = await readMeta(req.params.id);
  if (!meta) { res.status(404).json({ error: 'Image not found' }); return null; }
  if (!(await canAccessMrn(req, meta.mrn))) { res.status(403).json({ error: 'Forbidden' }); return null; }
  return meta;
}

// ═══════════════════════════════════════════════════════════════════
// 0. Share an image — POST /api/images/share  { imageId, expiresInDays }
//    Declared before /:mrn so "share" is not treated as an MRN.
imagesRouter.post('/share', authenticate, requireRole('doctor', 'admin'), asyncHandler(async (req, res) => {
  const parsed = z.object({
    imageId: z.string().min(1),
    expiresInDays: z.number().int().min(1).max(MAX_SHARE_DAYS).optional(),
  }).safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid data', details: parsed.error.flatten() });
  }
  const days = parsed.data.expiresInDays ?? DEFAULT_SHARE_DAYS;
  const meta = await readMeta(parsed.data.imageId);
  if (!meta) return res.status(404).json({ error: 'Image not found' });
  if (!(await canAccessMrn(req, meta.mrn))) return res.status(403).json({ error: 'Forbidden' });

  const token = randomToken(16);
  const expiresAt = new Date(Date.now() + days * 86400000).toISOString();
  // Re-sharing replaces the previous link; drop its index row so the old
  // token stops working immediately instead of lingering until its expiry.
  const previousToken = meta.share?.token;
  meta.share = { token, expiresAt, createdBy: req.auth.subjectId, createdAt: new Date().toISOString() };
  await writeMeta(meta);
  await deleteShareIndex(previousToken);
  await writeShareIndex(token, meta);
  writeAudit({
    actorId: req.auth.subjectId, actorRole: req.auth.role, action: 'image.shared',
    targetId: meta.mrn, detail: { id: meta.id, expiresAt }, ip: req.ip,
  });

  res.json({ ok: true, shareToken: token, shareUrl: `/api/images/shared/${token}`, expiresAt });
}));

// 0b. Revoke a share link — DELETE /api/images/share/:token
//     Declared before DELETE /:id so "share" is never treated as an image id.
imagesRouter.delete('/share/:token', authenticate, requireRole('doctor', 'admin'), asyncHandler(async (req, res) => {
  const token = String(req.params.token || '');
  const rec = await readShareIndex(token);
  if (!rec) return res.status(404).json({ error: 'Share link not found' });
  if (!(await canAccessMrn(req, rec.mrn))) return res.status(403).json({ error: 'Forbidden' });

  const meta = await readMeta(rec.imageId);
  if (meta?.share?.token === token) {
    delete meta.share;
    await writeMeta(meta);
  }
  await deleteShareIndex(token);
  writeAudit({
    actorId: req.auth.subjectId, actorRole: req.auth.role, action: 'image.share_revoked',
    targetId: rec.mrn, detail: { id: rec.imageId }, ip: req.ip,
  });
  res.json({ ok: true, message: 'Share link revoked' });
}));

// ═══════════════════════════════════════════════════════════════
// 1. Upload  POST /api/images/:mrn   (raw body, x-filename header)
//    NOTE: declared AFTER /share so the literal segment is never swallowed
//    by the :mrn parameter.
// Shared write path: the upload route and the DICOM ingest route both use it,
// so a scanner-filed study lands in exactly the same store, index and shape
// as a hand-uploaded image.
export async function ingestImageBytes({ mrn, buf, originalName, uploadedBy, note, capturedAt, forceExt, maxBytes }) {
  const limit = maxBytes || MAX_IMAGE_BYTES;
  const declaredName = String(originalName || 'image').replace(/[^\w.\- ()]/g, '_').slice(0, 120);
  const ext = forceExt || sniffImageExt(buf, extname(declaredName));
  if (!ext) return { error: 'Unsupported image type (png, jpg, gif, webp, bmp, dcm)', status: 415 };
  if (buf.length > limit) return { error: `File too large (max ${Math.round(limit / 1024 / 1024)} MB)`, status: 413 };

  const id = randomToken(12);
  const sha256 = createHash('sha256').update(buf).digest('hex');
  const meta = {
    id, mrn, ext,
    originalName: declaredName.toLowerCase().endsWith(ext) ? declaredName : declaredName + ext,
    mimeType: MIME_BY_EXT[ext] || 'application/octet-stream',
    sizeBytes: buf.length,
    sha256,
    note: String(note || '').slice(0, 300),
    capturedAt: capturedAt || null,
    uploadedBy,
    createdAt: new Date().toISOString(),
    share: null,
  };

  // File first, metadata second, with cleanup: a failed metadata write must
  // not leave an unlisted file on disk.
  writeFileSync(filePath(meta), buf);
  try {
    await writeMeta(meta);
    await addToIndex(meta);
  } catch (err) {
    try { unlinkSync(filePath(meta)); } catch {}
    return { error: 'Could not store image metadata', status: 500 };
  }
  return { image: publicMeta(meta), sha256, meta };
}

imagesRouter.post('/:mrn', authenticate, requireRole('doctor', 'admin'), asyncHandler(async (req, res) => {
  const mrn = String(req.params.mrn || '').toUpperCase();
  if (!(await canAccessMrn(req, mrn))) return res.status(403).json({ error: 'Forbidden' });

  let buf;
  if (Buffer.isBuffer(req.body) && req.body.length) buf = req.body;
  else {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    buf = Buffer.concat(chunks);
  }
  if (!buf.length) return res.status(400).json({ error: 'Empty body — send the image bytes' });

  const result = await ingestImageBytes({
    mrn, buf,
    originalName: req.headers['x-filename'] || 'image',
    uploadedBy: req.auth.subjectId,
    note: req.headers['x-note'] || '',
    capturedAt: req.headers['x-captured-at'] || null,
  });
  if (result.error) return res.status(result.status || 500).json({ error: result.error });

  writeAudit({
    actorId: req.auth.subjectId, actorRole: req.auth.role, action: 'image.uploaded',
    targetId: mrn, detail: { id: result.image.id, bytes: buf.length, mimeType: result.image.mimeType }, ip: req.ip,
  });

  res.status(201).json({ ok: true, image: result.image, sha256: result.sha256 });
}));

// ═══════════════════════════════════════════════════════════════════
// 2. Public share read — GET /api/images/shared/:token
//    MUST be declared before /:id so the literal segment wins.
//    Serves bytes only; no identifiers leave the server.
imagesRouter.get('/shared/:token', asyncHandler(async (req, res) => {
  const token = String(req.params.token || '');
  // randomToken() produces base64url — 16 bytes → 22 chars.
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) return res.status(404).json({ error: 'Not found' });

  // One indexed row read. Unknown, revoked and never-existed all 404 alike, so
  // a prober cannot tell a revoked token from a random one.
  const rec = await readShareIndex(token);
  if (!rec) return res.status(404).json({ error: 'Not found' });
  if (!rec.expiresAt || Date.parse(rec.expiresAt) < Date.now()) {
    return res.status(410).json({ error: 'Share link expired' });
  }

  const m = await readMeta(rec.imageId);
  if (!m) return res.status(404).json({ error: 'Not found' });
  const p = filePath(m);
  if (!existsSync(p)) return res.status(404).json({ error: 'Not found' });
  const buf = readFileSync(p);
  if (createHash('sha256').update(buf).digest('hex') !== m.sha256) {
    return res.status(500).json({ error: 'Integrity check failed — image may be corrupted' });
  }
  return sendBytes(res, buf, m.mimeType, 'shared' + m.ext);
}));

// ═══════════════════════════════════════════════════════════════════
// ═══════════════════════════════════════════════════════════════════
// 4. Profile picture — GET /api/images/profile/:patientId (latest image)
imagesRouter.get('/profile/:patientId', authenticate, requireRole('doctor', 'admin'), asyncHandler(async (req, res) => {
  const mrn = String(req.params.patientId || '').toUpperCase();
  if (!(await canAccessMrn(req, mrn))) return res.status(403).json({ error: 'Forbidden' });
  const [latest] = await listMrnImages(mrn, req.auth.subjectId);
  if (!latest) return res.status(404).json({ error: 'No profile picture found' });
  res.json({ image: publicMeta(latest) });
}));

// ═══════════════════════════════════════════════════════════════════
// 5. Gallery — GET /api/images?mrn=ABC123
imagesRouter.get('/', authenticate, requireRole('doctor', 'admin'), asyncHandler(async (req, res) => {
  const mrn = String(req.query.mrn || '').toUpperCase();
  if (!mrn) return res.status(400).json({ error: 'mrn query parameter is required' });
  if (!(await canAccessMrn(req, mrn))) return res.status(403).json({ error: 'Forbidden' });

  const limit = Math.min(500, Math.max(1, Number(req.query.limit) || 200));
  const offset = Math.max(0, Number(req.query.offset) || 0);
  const metas = await listMrnImages(mrn, req.auth.subjectId);
  res.json({
    images: metas.slice(offset, offset + limit).map(publicMeta),
    total: metas.length,
    limit,
    offset,
    hasMore: offset + limit < metas.length,
  });
}));

// ═══════════════════════════════════════════════════════════════════
// 6. Metadata — GET /api/images/:id
imagesRouter.get('/:id', authenticate, requireRole('doctor', 'admin'), asyncHandler(async (req, res) => {
  const meta = await loadAuthorized(req, res);
  if (!meta) return;
  res.json({ image: publicMeta(meta) });
}));

// 7. Bytes — GET /api/images/:id/file
imagesRouter.get('/:id/file', authenticate, requireRole('doctor', 'admin'), asyncHandler(async (req, res) => {
  const meta = await loadAuthorized(req, res);
  if (!meta) return;
  const p = filePath(meta);
  if (!existsSync(p)) return res.status(404).json({ error: 'File missing' });
  let buf;
  try { buf = readFileSync(p); } catch { return res.status(500).json({ error: 'Read failed' }); }
  if (createHash('sha256').update(buf).digest('hex') !== meta.sha256) {
    return res.status(500).json({ error: 'Integrity check failed — image may be corrupted' });
  }
  sendBytes(res, buf, meta.mimeType, meta.originalName);
}));

// ═══════════════════════════════════════════════════════════════════
// 8. Delete — DELETE /api/images/:id
imagesRouter.delete('/:id', authenticate, requireRole('doctor', 'admin'), asyncHandler(async (req, res) => {
  const meta = await loadAuthorized(req, res);
  if (!meta) return;

  try { if (statSync(filePath(meta)).isFile()) unlinkSync(filePath(meta)); } catch {}
  await db.prepare('DELETE FROM kv_store WHERE k = ?').run('img_' + meta.id);
  await deleteShareIndex(meta.share?.token);
  try { await removeFromIndex(meta); } catch { /* index self-heals on next read */ }
  writeAudit({
    actorId: req.auth.subjectId, actorRole: req.auth.role, action: 'image.deleted',
    targetId: meta.mrn, detail: { id: meta.id }, ip: req.ip,
  });
  res.json({ ok: true, message: 'Image deleted' });
}));
