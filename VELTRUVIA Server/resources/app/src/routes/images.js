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
import { mkdirSync, writeFileSync, readFileSync, existsSync, unlinkSync, statSync, renameSync, rmSync, createWriteStream, openSync, readSync, closeSync } from 'node:fs';
import { join, dirname as _dirname, extname } from 'node:path';
import { db, writeAudit } from '../db/index.js';
import { encryptPHI, decryptPHI, randomToken } from '../crypto.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/validate.js';
import { canAccessMrn } from './enhancements.js';
import { readDicomMetadata } from '../clinical/dicom.js';

export const imagesRouter = Router();

const DATA_DIR = _dirname(process.env.DB_PATH || './data/veltruvia.db');
const IMAGE_DIR = join(DATA_DIR, 'images');
try { mkdirSync(IMAGE_DIR, { recursive: true }); } catch {}

const MAX_IMAGE_BYTES = 50 * 1024 * 1024; // 50 MB per file (streamed to disk, never buffered)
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
  if (meta.library) return;
  const ids = (await readIndex(meta.mrn)) || [];
  if (ids.includes(meta.id)) return;
  ids.push(meta.id);
  await writeIndex(meta.mrn, ids, meta.uploadedBy);
}

async function removeFromIndex(meta) {
  if (meta.library) return;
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

// ── Reference MRI library index ───────────────────────────────────
// Shared reference studies have no patient chart. Their metadata lives in
// the same `img_<id>` rows with `library: true` and `mrn: null`, so every
// gallery scan ignores them, and one encrypted row (`reflib_ids`) lists the
// ids. The row is rebuilt from a full scan whenever it is missing or stale.
const LIB_INDEX_KEY = 'reflib_ids';

async function readLibIndex() {
  const row = await db.prepare('SELECT v_enc FROM kv_store WHERE k = ?').get(LIB_INDEX_KEY);
  if (!row) return null;
  try {
    const v = JSON.parse(decryptPHI(row.v_enc));
    return Array.isArray(v?.ids) ? v.ids.filter((id) => typeof id === 'string') : null;
  } catch { return null; }
}

async function writeLibIndex(ids, owner) {
  const v = encryptPHI(JSON.stringify({ ids, updatedAt: new Date().toISOString() }));
  const existing = await db.prepare('SELECT k FROM kv_store WHERE k = ?').get(LIB_INDEX_KEY);
  if (existing) {
    await db.prepare("UPDATE kv_store SET v_enc = ?, updated_at = datetime('now') WHERE k = ?")
      .run(v, LIB_INDEX_KEY);
  } else {
    await db.prepare("INSERT INTO kv_store (owner_id, k, v_enc, updated_at) VALUES (?, ?, ?, datetime('now'))")
      .run(owner || 'system', LIB_INDEX_KEY, v);
  }
}

async function addToLibIndex(meta) {
  const ids = (await readLibIndex()) || [];
  if (ids.includes(meta.id)) return;
  ids.push(meta.id);
  await writeLibIndex(ids, meta.uploadedBy);
}

async function removeFromLibIndex(meta) {
  const ids = await readLibIndex();
  if (!ids || !ids.includes(meta.id)) return;
  const next = ids.filter((id) => id !== meta.id);
  if (next.length) await writeLibIndex(next, meta.uploadedBy);
  else await db.prepare('DELETE FROM kv_store WHERE k = ?').run(LIB_INDEX_KEY);
}

async function scanLibrary() {
  const rows = await db.prepare("SELECT v_enc FROM kv_store WHERE k LIKE 'img_%'").all();
  const metas = [];
  for (const r of rows) {
    let m;
    try { m = JSON.parse(decryptPHI(r.v_enc)); } catch { continue; }
    if (m?.library === true && m.id) metas.push(m);
  }
  metas.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  return metas;
}

async function listLibrary(owner) {
  const ids = await readLibIndex();
  if (ids) {
    const metas = [];
    let stale = false;
    for (const id of ids) {
      const m = await readMeta(id);
      if (!m || m.library !== true) { stale = true; continue; }
      metas.push(m);
    }
    if (!stale) return metas.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  }
  const metas = await scanLibrary();
  try { await writeLibIndex(metas.map((m) => m.id), owner || metas[0]?.uploadedBy || 'system'); } catch {}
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
    dicom: m.dicom ?? null,
    measurements: Array.isArray(m.measurements)
      ? m.measurements.map((x) => ({ id: x.id, points: x.points, mm: x.mm, unit: x.unit, label: x.label || '', createdAt: x.createdAt }))
      : [],
    note: m.note ?? '',
    url: `/api/images/${m.id}/file`,
    library: m.library === true,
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
  // Reference library studies are shared across charts; only the route's
  // clinician role guard applies to them.
  if (meta.library === true) return meta;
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
  if (meta.library === true) return res.status(403).json({ error: 'Reference library images cannot be shared' });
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
// 0c. Saved ruler marks on one image
//     POST   /api/images/:id/measurements      { points, mm, unit, label? }
//     DELETE /api/images/:id/measurements/:mid
const measureSchema = z.object({
  points: z.array(z.array(z.number().finite()).min(2).max(3)).length(2),
  mm: z.number().finite().min(0).max(100000),
  unit: z.enum(['mm', 'px']).default('mm'),
  label: z.string().max(80).optional(),
});

imagesRouter.post('/:id/measurements', authenticate, requireRole('doctor', 'admin'), asyncHandler(async (req, res) => {
  const meta = await loadAuthorized(req, res);
  if (!meta) return;
  const parsed = measureSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid measurement', details: parsed.error.flatten() });
  const list = Array.isArray(meta.measurements) ? meta.measurements : [];
  if (list.length >= 200) return res.status(400).json({ error: 'Too many measurements on this image (max 200)' });
  const m = {
    id: randomToken(8),
    points: parsed.data.points.map((p) => p.map((n) => Math.round(n * 1000) / 1000)),
    mm: Math.round(parsed.data.mm * 10) / 10,
    unit: parsed.data.unit,
    ...(parsed.data.label ? { label: parsed.data.label.slice(0, 80) } : {}),
    createdAt: new Date().toISOString(),
    createdBy: req.auth.subjectId,
  };
  meta.measurements = [...list, m];
  await writeMeta(meta);
  writeAudit({
    actorId: req.auth.subjectId, actorRole: req.auth.role, action: 'image.measurement_added',
    targetId: meta.mrn || 'library', detail: { id: meta.id, measurementId: m.id, mm: m.mm, unit: m.unit }, ip: req.ip,
  });
  res.status(201).json({ ok: true, measurement: m });
}));

imagesRouter.delete('/:id/measurements/:mid', authenticate, requireRole('doctor', 'admin'), asyncHandler(async (req, res) => {
  const meta = await loadAuthorized(req, res);
  if (!meta) return;
  const list = Array.isArray(meta.measurements) ? meta.measurements : [];
  const next = list.filter((m) => m.id !== String(req.params.mid));
  if (next.length === list.length) return res.status(404).json({ error: 'Measurement not found' });
  meta.measurements = next;
  await writeMeta(meta);
  writeAudit({
    actorId: req.auth.subjectId, actorRole: req.auth.role, action: 'image.measurement_deleted',
    targetId: meta.mrn || 'library', detail: { id: meta.id, measurementId: String(req.params.mid) }, ip: req.ip,
  });
  res.json({ ok: true });
}));

// ═══════════════════════════════════════════════════════════════
// 1. Upload  POST /api/images/:mrn   (raw body, x-filename header)
//    NOTE: declared AFTER /share so the literal segment is never swallowed
//    by the :mrn parameter.
// Shared write path: the upload route and the DICOM ingest route both use it,
// so a scanner-filed study lands in exactly the same store, index and shape
// as a hand-uploaded image.
function cleanImageName(name) {
  return String(name || 'image').replace(/[^\w.\- ()]/g, '_').slice(0, 120);
}

/** Read width/height from common image headers (no decoding, no extra deps). */
function imageDimensions(buf, ext) {
  try {
    if (ext === '.png' && buf.length >= 24) return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
    if (ext === '.gif' && buf.length >= 10) return { width: buf.readUInt16LE(6), height: buf.readUInt16LE(8) };
    if (ext === '.bmp' && buf.length >= 26) return { width: Math.abs(buf.readInt32LE(18)), height: Math.abs(buf.readInt32LE(22)) };
    if (ext === '.webp' && buf.length >= 30) {
      const fourcc = buf.toString('latin1', 12, 16);
      if (fourcc === 'VP8X') return { width: 1 + buf.readUIntLE(24, 3), height: 1 + buf.readUIntLE(27, 3) };
      if (fourcc === 'VP8L') {
        const b = buf.readUInt32LE(21);
        return { width: (b & 0x3FFF) + 1, height: ((b >> 14) & 0x3FFF) + 1 };
      }
      if (fourcc === 'VP8 ') return { width: buf.readUInt16LE(26) & 0x3FFF, height: buf.readUInt16LE(28) & 0x3FFF };
    }
    if (ext === '.jpg' || ext === '.jpeg') {
      let i = 2;
      while (i + 9 < buf.length) {
        if (buf[i] !== 0xFF) { i++; continue; }
        const marker = buf[i + 1];
        if (marker === 0xFF) { i++; continue; }
        if (marker >= 0xC0 && marker <= 0xCF && marker !== 0xC4 && marker !== 0xC8 && marker !== 0xCC) {
          return { width: buf.readUInt16BE(i + 7), height: buf.readUInt16BE(i + 5) };
        }
        if (marker === 0xD8 || marker === 0x01 || (marker >= 0xD0 && marker <= 0xD7)) { i += 2; continue; }
        const len = buf.readUInt16BE(i + 2);
        if (len < 2) break;
        i += 2 + len;
      }
    }
  } catch {}
  return { width: null, height: null };
}

/** Compact, printable copy of the DICOM tags the viewer needs for grouping. */
function dicomInfo(tags) {
  if (!tags) return null;
  const txt = (v, max) => String(v ?? '').replace(/[^\x20-\x7E]/g, '').trim().slice(0, max) || null;
  const n = Number(tags.instanceNumber);
  // Pixel Spacing (0028,0030) is "row\\column" in millimetres per pixel; it
  // turns the viewer ruler from screen pixels into a real length.
  const spacing = String(tags.pixelSpacing || '').split('\\').map((x) => Number(String(x).trim()));
  const pixelSpacing = spacing.length >= 2 && spacing[0] > 0 && spacing[1] > 0
    && Number.isFinite(spacing[0]) && Number.isFinite(spacing[1]) ? [spacing[0], spacing[1]] : null;
  const rows = Number(tags.rows);
  const cols = Number(tags.columns);
  return {
    studyInstanceUid: txt(tags.studyInstanceUid, 128),
    seriesInstanceUid: txt(tags.seriesInstanceUid, 128),
    sopInstanceUid: txt(tags.sopInstanceUid, 128),
    instanceNumber: Number.isFinite(n) ? n : null,
    pixelSpacing,
    rows: Number.isFinite(rows) && rows > 0 ? rows : null,
    columns: Number.isFinite(cols) && cols > 0 ? cols : null,
    modality: txt(tags.modality, 16),
    studyDate: txt(tags.studyDate, 16),
    studyDescription: txt(tags.studyDescription, 120),
  };
}

async function storeImage({ mrn, library, originalName, uploadedBy, note, capturedAt, ext, sizeBytes, sha256, dicom, width = null, height = null, placeFile }) {
  const declaredName = cleanImageName(originalName);
  const id = randomToken(12);
  const meta = {
    id, mrn: library ? null : mrn, ext,
    ...(library ? { library: true } : {}),
    originalName: declaredName.toLowerCase().endsWith(ext) ? declaredName : declaredName + ext,
    mimeType: MIME_BY_EXT[ext] || 'application/octet-stream',
    sizeBytes,
    sha256,
    width: width ?? null,
    height: height ?? null,
    note: String(note || '').slice(0, 300),
    capturedAt: capturedAt || null,
    dicom: dicom || null,
    measurements: [],
    uploadedBy,
    createdAt: new Date().toISOString(),
    share: null,
  };

  // File first, metadata second, with cleanup: a failed metadata write must
  // not leave an unlisted file on disk.
  try { placeFile(filePath(meta)); }
  catch { return { error: 'Could not store image file', status: 500 }; }
  try {
    await writeMeta(meta);
    if (library) await addToLibIndex(meta); else await addToIndex(meta);
  } catch (err) {
    try { unlinkSync(filePath(meta)); } catch {}
    return { error: 'Could not store image metadata', status: 500 };
  }
  return { image: publicMeta(meta), sha256, meta };
}

export async function ingestImageBytes({ mrn, buf, originalName, uploadedBy, note, capturedAt, forceExt, maxBytes, library = false }) {
  const limit = maxBytes || MAX_IMAGE_BYTES;
  const declaredName = cleanImageName(originalName);
  const ext = forceExt || sniffImageExt(buf, extname(declaredName));
  if (!ext) return { error: 'Unsupported image type (png, jpg, gif, webp, bmp, dcm)', status: 415 };
  if (buf.length > limit) return { error: `File too large (max ${Math.round(limit / 1024 / 1024)} MB)`, status: 413 };
  let dicom = null;
  if (ext === '.dcm') {
    const r = readDicomMetadata(buf);
    if (r.ok) dicom = dicomInfo(r.tags);
  }
  const dims = ext === '.dcm'
    ? { width: dicom?.columns ?? null, height: dicom?.rows ?? null }
    : imageDimensions(buf, ext);
  return storeImage({
    mrn, library, originalName: declaredName, uploadedBy, note, capturedAt, ext,
    sizeBytes: buf.length, sha256: createHash('sha256').update(buf).digest('hex'), dicom,
    width: dims.width, height: dims.height,
    placeFile: (p) => writeFileSync(p, buf),
  });
}

/** Read the first `max` bytes of a file without loading the whole upload. */
function readHead(path, max) {
  const fd = openSync(path, 'r');
  try {
    const size = Math.min(max, statSync(path).size);
    const buf = Buffer.alloc(size);
    let off = 0;
    while (off < size) {
      const n = readSync(fd, buf, off, size - off, off);
      if (n <= 0) break;
      off += n;
    }
    return off === size ? buf : buf.subarray(0, off);
  } finally { closeSync(fd); }
}

// The browser uploads files as a raw request body. Stream each one straight
// to a temp file inside IMAGE_DIR while hashing, and stop reading the moment
// the limit is crossed — the body never sits in memory.
async function receiveToTemp(req, maxBytes) {
  const limit = maxBytes || MAX_IMAGE_BYTES;
  const tooBig = `File too large (max ${Math.round(limit / 1024 / 1024)} MB)`;
  const declared = Number(req.headers['content-length']);
  if (Number.isFinite(declared) && declared > limit) return { error: tooBig, status: 413 };

  const tmpPath = join(IMAGE_DIR, '.upload-' + randomToken(9) + '.part');
  const out = createWriteStream(tmpPath);
  const hash = createHash('sha256');
  let size = 0;
  let aborted = false;
  const cleanup = () => { try { rmSync(tmpPath, { force: true }); } catch {} };

  try {
    await new Promise((resolve, reject) => {
      let settled = false;
      const done = (fn, arg) => { if (settled) return; settled = true; fn(arg); };
      req.on('data', (chunk) => {
        if (aborted || settled) return;
        size += chunk.length;
        if (size > limit) {
          aborted = true;
          req.pause();
          out.destroy();
          cleanup();
          done(reject, Object.assign(new Error(tooBig), { status: 413 }));
          return;
        }
        hash.update(chunk);
        if (!out.write(chunk)) { req.pause(); out.once('drain', () => req.resume()); }
      });
      req.on('end', () => { if (!aborted) out.end(); });
      req.on('aborted', () => { aborted = true; out.destroy(); cleanup(); done(reject, Object.assign(new Error('Upload aborted'), { status: 400 })); });
      req.on('error', () => { aborted = true; out.destroy(); cleanup(); done(reject, Object.assign(new Error('Upload failed'), { status: 400 })); });
      out.on('error', () => { aborted = true; cleanup(); done(reject, Object.assign(new Error('Upload failed'), { status: 500 })); });
      out.on('finish', () => done(resolve));
    });
  } catch (err) {
    cleanup();
    return { error: err.status === 413 ? tooBig : (err.message || 'Upload failed'), status: err.status || 400 };
  }
  if (!size) { cleanup(); return { error: 'Empty body — send the image bytes', status: 400 }; }
  return { tmpPath, sizeBytes: size, sha256: hash.digest('hex') };
}

/** File a streamed upload: sniff type, read DICOM tags, then move into place. */
async function ingestUploadedFile({ mrn, library, tmpPath, sizeBytes, sha256, originalName, uploadedBy, note, capturedAt, maxBytes }) {
  const limit = maxBytes || MAX_IMAGE_BYTES;
  if (sizeBytes > limit) return { error: `File too large (max ${Math.round(limit / 1024 / 1024)} MB)`, status: 413 };
  const declaredName = cleanImageName(originalName);
  const head = readHead(tmpPath, 2 * 1024 * 1024);
  const ext = sniffImageExt(head, extname(declaredName));
  if (!ext) return { error: 'Unsupported image type (png, jpg, gif, webp, bmp, dcm)', status: 415 };
  let dicom = null;
  if (ext === '.dcm') {
    let r = readDicomMetadata(head);
    if (!r.ok && sizeBytes > head.length) {
      try { r = readDicomMetadata(readFileSync(tmpPath)); } catch { r = { ok: false }; }
    }
    if (r.ok) dicom = dicomInfo(r.tags);
  }
  const dims = ext === '.dcm'
    ? { width: dicom?.columns ?? null, height: dicom?.rows ?? null }
    : imageDimensions(head, ext);
  return storeImage({
    mrn, library, originalName: declaredName, uploadedBy, note, capturedAt, ext,
    sizeBytes, sha256, dicom, width: dims.width, height: dims.height,
    placeFile: (p) => renameSync(tmpPath, p),
  });
}

// ═══════════════════════════════════════════════════════════════
// 1b. Reference MRI library — POST /api/images/library (raw body)
//     Shared studies that belong to no patient chart, for comparison and
//     teaching. Declared before /:mrn so "library" is not treated as an MRN.
imagesRouter.post('/library', authenticate, requireRole('doctor', 'admin'), asyncHandler(async (req, res) => {
  const received = await receiveToTemp(req, MAX_IMAGE_BYTES);
  if (received.error) { try { req.resume(); } catch {} return res.status(received.status).json({ error: received.error }); }

  let result;
  try {
    result = await ingestUploadedFile({
      mrn: null, library: true, tmpPath: received.tmpPath,
      sizeBytes: received.sizeBytes, sha256: received.sha256,
      originalName: req.headers['x-filename'] || 'mri',
      uploadedBy: req.auth.subjectId,
      note: req.headers['x-note'] || '',
      capturedAt: req.headers['x-captured-at'] || null,
    });
  } finally {
    try { rmSync(received.tmpPath, { force: true }); } catch {}
  }
  if (result.error) return res.status(result.status || 500).json({ error: result.error });

  writeAudit({
    actorId: req.auth.subjectId, actorRole: req.auth.role, action: 'image.library_uploaded',
    targetId: 'library', detail: { id: result.image.id, bytes: received.sizeBytes, mimeType: result.image.mimeType, series: result.image.dicom?.seriesInstanceUid || null }, ip: req.ip,
  });

  res.status(201).json({ ok: true, image: result.image, sha256: result.sha256 });
}));

// 1c. List the reference library — GET /api/images/library
//     Declared before GET /:id so "library" is not treated as an image id.
imagesRouter.get('/library', authenticate, requireRole('doctor', 'admin'), asyncHandler(async (req, res) => {
  const limit = Math.min(500, Math.max(1, Number(req.query.limit) || 200));
  const offset = Math.max(0, Number(req.query.offset) || 0);
  const metas = await listLibrary(req.auth.subjectId);
  res.json({
    images: metas.slice(offset, offset + limit).map(publicMeta),
    total: metas.length,
    limit,
    offset,
    hasMore: offset + limit < metas.length,
  });
}));

imagesRouter.post('/:mrn', authenticate, requireRole('doctor', 'admin'), asyncHandler(async (req, res) => {
  const mrn = String(req.params.mrn || '').toUpperCase();
  if (!(await canAccessMrn(req, mrn))) return res.status(403).json({ error: 'Forbidden' });

  const received = await receiveToTemp(req, MAX_IMAGE_BYTES);
  if (received.error) { try { req.resume(); } catch {} return res.status(received.status).json({ error: received.error }); }

  let result;
  try {
    result = await ingestUploadedFile({
      mrn, tmpPath: received.tmpPath,
      sizeBytes: received.sizeBytes, sha256: received.sha256,
      originalName: req.headers['x-filename'] || 'image',
      uploadedBy: req.auth.subjectId,
      note: req.headers['x-note'] || '',
      capturedAt: req.headers['x-captured-at'] || null,
    });
  } finally {
    try { rmSync(received.tmpPath, { force: true }); } catch {}
  }
  if (result.error) return res.status(result.status || 500).json({ error: result.error });

  writeAudit({
    actorId: req.auth.subjectId, actorRole: req.auth.role, action: 'image.uploaded',
    targetId: mrn, detail: { id: result.image.id, bytes: received.sizeBytes, mimeType: result.image.mimeType, series: result.image.dicom?.seriesInstanceUid || null }, ip: req.ip,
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
  if (meta.library === true) { try { await removeFromLibIndex(meta); } catch { /* index self-heals on next read */ } }
  else { try { await removeFromIndex(meta); } catch { /* index self-heals on next read */ } }
  writeAudit({
    actorId: req.auth.subjectId, actorRole: req.auth.role, action: 'image.deleted',
    targetId: meta.mrn, detail: { id: meta.id }, ip: req.ip,
  });
  res.json({ ok: true, message: 'Image deleted' });
}));
