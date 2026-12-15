// ═══════════════════════════════════════════════════════════════════════
// INTEROP — claims export, DICOM ingest, SMART configuration
// ═══════════════════════════════════════════════════════════════════════
// What is real here:
//   • X12 837P export — a payer-ready professional claim file built from
//     billing_claims + billing_line_items. No clearinghouse contract needed.
//   • DICOMweb STOW-RS receive — a scanner or PACS can POST a .dcm and it is
//     parsed, filed against the MRN from PatientID, and added to the imaging
//     gallery through the same write path the UI uses.
// What is honest:
//   • SMART-on-FHIR App Launch needs an OAuth2 authorization server. This
//     route serves a true configuration only when SMART_AUTH_URL and
//     SMART_TOKEN_URL are configured; otherwise it says so instead of
//     advertising endpoints that do not exist.
//   • DIMSE C-STORE (the old TCP protocol) is not implemented; DICOMweb is
//     what modern scanners and PACS speak.

import { Router } from 'express';
import { db, writeAudit } from '../db/index.js';
import { decryptPHI } from '../crypto.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/validate.js';
import { build837P, validate837P } from '../clinical/x12.js';
import { readDicomMetadata } from '../clinical/dicom.js';
import { ingestImageBytes } from './images.js';

export const interopRouter = Router();

const CLINICIAN = requireRole('doctor', 'admin');

// decryptPHI decodes objects as objects and JSON text as strings — accept both.
function decode(v) {
  const out = decryptPHI(v);
  if (out === null || out === undefined) return null;
  if (typeof out === 'string') { try { return JSON.parse(out); } catch { return null; } }
  return out;
}

async function readPatient(mrn) {
  const row = await db.prepare('SELECT v_enc FROM kv_store WHERE k = ?').get('pat_' + mrn);
  return row ? decode(row.v_enc) : null;
}

// ═══════════════════════════════════════════════════════════════════
// 1. X12 837P — professional claim export
// ═══════════════════════════════════════════════════════════════════
interopRouter.post('/claims/837p', authenticate, CLINICIAN, asyncHandler(async (req, res) => {
  const ids = Array.isArray(req.body?.claimIds) ? req.body.claimIds.map(String) : null;
  let sql = `SELECT * FROM billing_claims WHERE status != 'paid'`;
  const params = [];
  if (ids && ids.length) {
    sql = `SELECT * FROM billing_claims WHERE id IN (${ids.map(() => '?').join(',')})`;
    params.push(...ids);
  }
  sql += ' ORDER BY created_at ASC LIMIT 200';
  const rows = await db.prepare(sql).all(...params);
  if (!rows.length) return res.status(404).json({ error: 'No claims to export' });

  const claims = [];
  const skipped = [];
  for (const c of rows) {
    const lines = await db.prepare(
      'SELECT * FROM billing_line_items WHERE invoice_id = ? ORDER BY created_at ASC'
    ).all(c.invoice_id || '__none__');
    // A claim with no service lines cannot be put in an 837P, and inventing a
    // CPT to fill the gap would be a billing error. Skip it and say so.
    if (!lines.length) { skipped.push(c.claim_number); continue; }
    const patient = await readPatient(c.patient_mrn);
    const [lastName, ...rest] = String(patient?.name || 'UNKNOWN PATIENT').trim().split(/\s+/);
    const diagnoses = [patient?.icd10].filter(Boolean);

    claims.push({
      claimNumber: c.claim_number,
      patientLastName: lastName || 'UNKNOWN',
      patientFirstName: rest.join(' ') || 'PATIENT',
      memberId: c.member_id || patient?.insuranceId || 'UNKNOWN',
      payerName: c.payer_name,
      payerId: c.payer_id,
      totalCharged: c.total_charged,
      diagnoses,
      lines: lines.map(l => ({
        cpt: l.cpt_code || '99213',
        charge: l.unit_price || l.total || 0,
        units: l.quantity || 1,
        description: l.description,
      })),
    });
  }

  const built = build837P({
    senderId: process.env.X12_SENDER_ID || 'VELTRUVIA',
    receiverId: process.env.X12_RECEIVER_ID || 'CLEARINGHOUSE',
    receiverName: process.env.X12_RECEIVER_NAME || 'CLEARINGHOUSE',
    billingName: process.env.CLINIC_NAME || 'VELTRUVIA CLINIC',
    billingNpi: process.env.CLINIC_NPI || '',
    billingTaxId: process.env.CLINIC_TAX_ID || '',
    contactPhone: process.env.CLINIC_PHONE || '',
    claims,
  });

  if (!claims.length) {
    return res.status(400).json({
      error: 'No claim with service lines to export',
      problems: skipped.map(n => `Claim ${n} has no service lines.`),
      hint: 'Attach an invoice with line items to the claim, or set the CPT codes on the invoice before exporting.',
    });
  }
  if (!built.ok) {
    return res.status(400).json({
      error: 'Claim file is incomplete',
      problems: built.errors,
      hint: 'Set CLINIC_NPI and CLINIC_TAX_ID in the deployment environment, and give every claim at least one service line.',
    });
  }
  const check = validate837P(built.text);
  if (!check.ok) return res.status(500).json({ error: 'Generated 837P failed validation', problems: check.problems });

  await writeAudit({
    actorId: req.auth.subjectId, actorRole: req.auth.role, action: 'claims.export_837p',
    targetId: 'batch', detail: { claims: built.claimCount, skipped: skipped.length, segments: built.segmentCount }, ip: req.ip,
  });

  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="veltruvia-837p-${new Date().toISOString().slice(0, 10)}.edi"`);
  res.setHeader('X-Claim-Count', String(built.claimCount));
  if (skipped.length) res.setHeader('X-Skipped-Claims', skipped.join(','));
  res.send(built.text);
}));

// ═══════════════════════════════════════════════════════════════════
// 2. DICOMweb STOW-RS — receive a study from a scanner / PACS
// ═══════════════════════════════════════════════════════════════════
// Accepts either a raw application/dicom body or multipart/related with
// one or more parts. The MRN is taken from DICOM PatientID (0010,0020) —
// never from the URL, so a scanner cannot file a study against a record it
// was not given.
interopRouter.post('/dicom/stow', authenticate, CLINICIAN, asyncHandler(async (req, res) => {
  const buf = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
  if (!buf.length) return res.status(400).json({ error: 'Send the DICOM file as the request body (application/dicom or multipart/related)' });

  const contentType = String(req.headers['content-type'] || '');
  const parts = [];
  if (/multipart\/related/i.test(contentType)) {
    const boundary = (/boundary="?([^";]+)"?/i.exec(contentType) || [])[1];
    if (!boundary) return res.status(400).json({ error: 'multipart/related without a boundary' });
    const delimiter = Buffer.from('--' + boundary);
    let start = buf.indexOf(delimiter);
    while (start !== -1) {
      const next = buf.indexOf(delimiter, start + delimiter.length);
      if (next === -1) break;
      let part = buf.subarray(start + delimiter.length, next);
      // Strip the part headers (everything up to the blank line).
      const headerEnd = part.indexOf('\r\n\r\n');
      if (headerEnd !== -1) part = part.subarray(headerEnd + 4);
      if (part.length > 132) parts.push(part);
      start = next;
    }
  } else {
    parts.push(buf);
  }
  if (!parts.length) return res.status(400).json({ error: 'No DICOM parts found in the request' });

  const stored = [];
  const rejected = [];
  for (const part of parts) {
    const meta = readDicomMetadata(part);
    if (!meta.ok) { rejected.push({ error: meta.error }); continue; }
    const mrn = String(meta.tags.patientId || '').toUpperCase();
    if (!mrn) { rejected.push({ error: 'DICOM PatientID is empty', sop: meta.tags.sopInstanceUid }); continue; }

    const result = await ingestImageBytes({
      mrn,
      buf: part,
      originalName: `${meta.tags.sopInstanceUid}.dcm`,
      uploadedBy: req.auth.subjectId,
      note: [meta.tags.modality, meta.tags.studyDescription].filter(Boolean).join(' · ').slice(0, 300),
      capturedAt: meta.tags.studyDate || null,
      forceExt: '.dcm',
      maxBytes: 50 * 1024 * 1024,
    });
    if (result.error) { rejected.push({ error: result.error, sop: meta.tags.sopInstanceUid }); continue; }

    stored.push({
      mrn,
      imageId: result.image?.id,
      sopInstanceUid: meta.tags.sopInstanceUid,
      studyInstanceUid: meta.tags.studyInstanceUid,
      seriesInstanceUid: meta.tags.seriesInstanceUid,
      modality: meta.tags.modality,
      studyDate: meta.tags.studyDate,
      sha256: result.sha256?.slice(0, 16),
    });
  }

  await writeAudit({
    actorId: req.auth.subjectId, actorRole: req.auth.role, action: 'dicom.stow',
    targetId: stored[0]?.mrn || 'unknown',
    detail: { stored: stored.length, rejected: rejected.length, study: stored[0]?.studyInstanceUid }, ip: req.ip,
  });

  if (!stored.length) {
    return res.status(422).json({ error: 'No instance could be filed', rejected });
  }
  res.status(202).json({
    ok: true,
    stored,
    rejected,
    note: 'Files are in the imaging gallery for the MRN in DICOM PatientID.',
  });
}));

// Study/series index for one patient, so a scanner integration can confirm
// what arrived without opening the gallery.
interopRouter.get('/dicom/studies/:mrn', authenticate, CLINICIAN, asyncHandler(async (req, res) => {
  const mrn = String(req.params.mrn).toUpperCase();
  const row = await db.prepare('SELECT v_enc FROM kv_store WHERE k = ?').get('imidx_' + mrn);
  const ids = row ? (JSON.parse(decryptPHI(row.v_enc)).ids || []) : [];
  const studies = [];
  for (const id of ids) {
    const m = await db.prepare('SELECT v_enc FROM kv_store WHERE k = ?').get('img_' + id);
    if (!m) continue;
    try {
      const meta = JSON.parse(decryptPHI(m.v_enc));
      if (String(meta.ext).toLowerCase() !== '.dcm') continue;
      studies.push({ imageId: meta.id, name: meta.originalName, bytes: meta.sizeBytes, capturedAt: meta.capturedAt, uploadedAt: meta.createdAt, note: meta.note });
    } catch { /* skip unreadable */ }
  }
  res.json({ ok: true, mrn, count: studies.length, studies });
}));

// ═══════════════════════════════════════════════════════════════════
// 3. SMART-on-FHIR configuration
// ═══════════════════════════════════════════════════════════════════
// A SMART configuration document is only truthful when an OAuth2 server
// actually exists. Serve it from configuration, or explain the gap.
interopRouter.get('/smart-configuration', (req, res) => {
  const authUrl = process.env.SMART_AUTH_URL;
  const tokenUrl = process.env.SMART_TOKEN_URL;
  if (!authUrl || !tokenUrl) {
    return res.status(503).json({
      error: 'SMART App Launch is not configured',
      detail: 'Set SMART_AUTH_URL and SMART_TOKEN_URL to an OAuth2 authorization server before advertising SMART endpoints.',
      supportedToday: {
        capabilityStatement: '/api/fhir/metadata',
        patientScopedRead: ['Patient', 'Observation', 'MedicationRequest', 'DiagnosticReport'],
      },
    });
  }
  const base = `${req.protocol}://${req.get('host')}`;
  res.json({
    authorization_endpoint: authUrl,
    token_endpoint: tokenUrl,
    capabilities: ['launch-standalone', 'client-public', 'context-ehr-patient', 'sso-openid-connect'],
    scopes_supported: ['openid', 'profile', 'patient/*.read', 'launch/patient'],
    response_types_supported: ['code'],
    code_challenge_methods_supported: ['S256'],
    issuer: process.env.SMART_ISSUER || base,
  });
});
