// ═══════════════════════════════════════════════════════════════════════
// CARE OPERATIONS — caregiver access, patient timeline, care plan
// ═══════════════════════════════════════════════════════════════════════
// Three things a clinic could not do before:
//   1. Give a named caregiver a scoped, revocable, audited view of the care
//      plan — without creating a second login or exposing notes/imaging.
//   2. Answer "show me everything that happened to this patient" in one
//      ordered timeline across audit, co-signatures, alerts, chemo and boards.
//   3. Give the patient a plain answer to "what happens next, and when?".
//
// Caregiver access is a TOKEN, not an account: sha256-hashed at rest, scoped
// by a comma list, revoked by status, and every read writes an audit row.

import { Router } from 'express';
import { createHash } from 'node:crypto';
import { db, writeAudit } from '../db/index.js';
import { encryptPHI, decryptPHI, randomToken } from '../crypto.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/validate.js';
import { buildCarePlan, explainLabRow } from '../clinical/careplan.js';
import { canAccessMrn } from './enhancements.js';

export const careOpsRouter = Router();

const CLINICIAN = requireRole('doctor', 'admin');
const ALL_SCOPES = new Set(['plan', 'results', 'appointments']);
const nowIso = () => new Date().toISOString();
const sha256 = s => createHash('sha256').update(String(s)).digest('hex');

// decryptPHI decodes objects as objects and JSON text as strings — accept both.
function decode(v) {
  const out = decryptPHI(v);
  if (out === null || out === undefined) return null;
  if (typeof out === 'string') { try { return JSON.parse(out); } catch { return null; } }
  return out;
}

async function readPatient(mrn) {
  const row = await db.prepare('SELECT owner_id, v_enc FROM kv_store WHERE k = ?').get('pat_' + mrn);
  if (!row) return null;
  return decode(row.v_enc);
}

async function chemoFor(mrn) {
  try { return await db.prepare('SELECT * FROM chemo_cycles WHERE patient_mrn = ? ORDER BY created_at DESC').all(mrn); }
  catch { return []; }
}
async function apptsFor(mrn) {
  try { return await db.prepare('SELECT * FROM appointments WHERE patient_mrn = ? ORDER BY date ASC').all(mrn); }
  catch { return []; }
}

// ═══════════════════════════════════════════════════════════════════
// 1. CAREGIVER DELEGATED ACCESS
// ═══════════════════════════════════════════════════════════════════

careOpsRouter.post('/caregiver', authenticate, CLINICIAN, asyncHandler(async (req, res) => {
  const mrn = String(req.body?.mrn || '').toUpperCase();
  const name = String(req.body?.name || '').trim();
  if (!mrn || !name) return res.status(400).json({ error: 'mrn and name are required' });
  if (!(await canAccessMrn(req, mrn))) return res.status(403).json({ error: 'Forbidden' });

  const scopes = String(req.body?.scopes || 'plan,results')
    .split(',').map(s => s.trim()).filter(s => ALL_SCOPES.has(s));
  if (!scopes.length) return res.status(400).json({ error: 'At least one scope is required (plan, results, appointments)' });
  if (!req.body?.consent) {
    return res.status(400).json({ error: 'Record the patient\'s consent before creating caregiver access (consent: true).' });
  }

  const token = randomToken(24);
  const id = randomToken(12);
  const ts = nowIso();
  await db.prepare(
    `INSERT INTO caregiver_links
       (id, patient_mrn, name, email_enc, phone_enc, relationship, scopes, token_hash, consent_by, consent_at, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?)`
  ).run(id, mrn, name.slice(0, 120),
    req.body?.email ? encryptPHI(String(req.body.email).slice(0, 200)) : null,
    req.body?.phone ? encryptPHI(String(req.body.phone).slice(0, 60)) : null,
    req.body?.relationship ? String(req.body.relationship).slice(0, 40) : null,
    scopes.join(','), sha256(token), req.auth.subjectId, ts, ts);

  await writeAudit({
    actorId: req.auth.subjectId, actorRole: req.auth.role, action: 'caregiver.grant',
    targetId: mrn, detail: { linkId: id, scopes: scopes.join(',') }, ip: req.ip,
  });

  // The raw token is returned exactly once; only its hash is stored.
  res.status(201).json({ ok: true, id, token, scopes, note: 'Give this token to the caregiver. It cannot be shown again.' });
}));

careOpsRouter.get('/caregiver/:mrn', authenticate, CLINICIAN, asyncHandler(async (req, res) => {
  const mrn = String(req.params.mrn).toUpperCase();
  if (!(await canAccessMrn(req, mrn))) return res.status(403).json({ error: 'Forbidden' });
  const rows = await db.prepare('SELECT * FROM caregiver_links WHERE patient_mrn = ? ORDER BY created_at DESC').all(mrn);
  res.json({
    ok: true,
    links: rows.map(r => ({
      id: r.id, name: r.name, relationship: r.relationship, scopes: r.scopes,
      status: r.status, consentAt: r.consent_at, consentBy: r.consent_by,
      createdAt: r.created_at, revokedAt: r.revoked_at,
      accessCount: r.access_count, lastAccessAt: r.last_access_at,
      email: r.email_enc ? decryptPHI(r.email_enc) : null,
      phone: r.phone_enc ? decryptPHI(r.phone_enc) : null,
    })),
  });
}));

careOpsRouter.post('/caregiver/:id/revoke', authenticate, CLINICIAN, asyncHandler(async (req, res) => {
  const row = await db.prepare('SELECT * FROM caregiver_links WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Caregiver link not found' });
  if (!(await canAccessMrn(req, row.patient_mrn))) return res.status(403).json({ error: 'Forbidden' });
  if (row.status === 'revoked') return res.status(409).json({ error: 'Already revoked' });

  await db.prepare("UPDATE caregiver_links SET status = 'revoked', revoked_by = ?, revoked_at = ? WHERE id = ?")
    .run(req.auth.subjectId, nowIso(), row.id);
  await writeAudit({
    actorId: req.auth.subjectId, actorRole: req.auth.role, action: 'caregiver.revoke',
    targetId: row.patient_mrn, detail: { linkId: row.id }, ip: req.ip,
  });
  res.json({ ok: true, status: 'revoked' });
}));

// ── Token-authenticated caregiver read (no session, no account) ──
async function caregiverFrom(req) {
  const raw = String(req.headers['x-caregiver-token'] || '').trim();
  if (!raw) return { error: 'Missing X-Caregiver-Token', status: 401 };
  const row = await db.prepare('SELECT * FROM caregiver_links WHERE token_hash = ?').get(sha256(raw));
  if (!row) return { error: 'Unknown caregiver token', status: 401 };
  if (row.status !== 'active') return { error: 'Caregiver access has been revoked', status: 403 };
  return { link: row, scopes: new Set(String(row.scopes).split(',').map(s => s.trim())) };
}

async function noteAccess(link, req, action) {
  await db.prepare('UPDATE caregiver_links SET last_access_at = ?, access_count = access_count + 1 WHERE id = ?')
    .run(nowIso(), link.id);
  await writeAudit({
    actorId: link.id, actorRole: 'caregiver', action,
    targetId: link.patient_mrn, detail: { caregiver: link.name, scopes: link.scopes }, ip: req.ip,
  });
}

careOpsRouter.get('/caregiver-self/plan', asyncHandler(async (req, res) => {
  const auth = await caregiverFrom(req);
  if (auth.error) return res.status(auth.status).json({ error: auth.error });
  const { link, scopes } = auth;
  if (!scopes.has('plan') && !scopes.has('appointments')) {
    return res.status(403).json({ error: 'This token does not include the care plan' });
  }
  const record = await readPatient(link.patient_mrn);
  if (!record) return res.status(404).json({ error: 'Record not found' });
  const plan = buildCarePlan({
    record,
    chemoCycles: scopes.has('plan') ? await chemoFor(link.patient_mrn) : [],
    appointments: scopes.has('appointments') ? await apptsFor(link.patient_mrn) : [],
  });
  await noteAccess(link, req, 'caregiver.read_plan');
  // Deliberately narrow: name + plan items only.
  res.json({
    ok: true,
    patient: { name: record.name, mrn: record.mrn },
    scopes: [...scopes],
    plan,
  });
}));

careOpsRouter.get('/caregiver-self/results', asyncHandler(async (req, res) => {
  const auth = await caregiverFrom(req);
  if (auth.error) return res.status(auth.status).json({ error: auth.error });
  const { link, scopes } = auth;
  if (!scopes.has('results')) return res.status(403).json({ error: 'This token does not include results' });
  const record = await readPatient(link.patient_mrn);
  if (!record) return res.status(404).json({ error: 'Record not found' });

  const labs = Array.isArray(record.labs) ? record.labs.slice(-25) : [];
  const explained = labs.map((row, i) => ({
    date: row.date || null,
    name: row.name || '',
    value: row.value,
    ref: row.ref || '',
    status: row.status || '',
    explanation: explainLabRow(row, i > 0 ? labs[i - 1] : null).text,
  }));
  await noteAccess(link, req, 'caregiver.read_results');
  res.json({ ok: true, patient: { name: record.name, mrn: record.mrn }, labs: explained });
}));

// ═══════════════════════════════════════════════════════════════════
// 2. CARE PLAN (clinical view)
// ═══════════════════════════════════════════════════════════════════

careOpsRouter.get('/plan/:mrn', authenticate, CLINICIAN, asyncHandler(async (req, res) => {
  const mrn = String(req.params.mrn).toUpperCase();
  if (!(await canAccessMrn(req, mrn))) return res.status(403).json({ error: 'Forbidden' });
  const record = await readPatient(mrn);
  if (!record) return res.status(404).json({ error: 'Record not found' });
  const plan = buildCarePlan({ record, chemoCycles: await chemoFor(mrn), appointments: await apptsFor(mrn) });
  res.json({ ok: true, mrn, plan });
}));

careOpsRouter.get('/results/:mrn', authenticate, CLINICIAN, asyncHandler(async (req, res) => {
  const mrn = String(req.params.mrn).toUpperCase();
  if (!(await canAccessMrn(req, mrn))) return res.status(403).json({ error: 'Forbidden' });
  const record = await readPatient(mrn);
  if (!record) return res.status(404).json({ error: 'Record not found' });
  const labs = Array.isArray(record.labs) ? record.labs.slice(-50) : [];
  res.json({
    ok: true,
    labs: labs.map((row, i) => ({ ...row, explanation: explainLabRow(row, i > 0 ? labs[i - 1] : null).text })),
  });
}));

// Patient's own view of the plan and results. The session subject for a
// patient is "ownerId::mrn", so the MRN is taken from the token, never the URL.
careOpsRouter.get('/patient-plan', authenticate, requireRole('kv-patient'), asyncHandler(async (req, res) => {
  const [ownerId, mrn] = String(req.auth.subjectId || '').split('::');
  if (!ownerId || !mrn) return res.status(401).json({ error: 'Invalid session' });
  const record = await readPatient(mrn);
  if (!record) return res.status(404).json({ error: 'Record not found' });
  const plan = buildCarePlan({ record, chemoCycles: await chemoFor(mrn), appointments: await apptsFor(mrn) });
  const labs = Array.isArray(record.labs) ? record.labs.slice(-15) : [];
  res.json({
    ok: true,
    plan,
    labs: labs.map((row, i) => ({ date: row.date || null, name: row.name || '', value: row.value, ref: row.ref || '', explanation: explainLabRow(row, i > 0 ? labs[i - 1] : null).text })),
  });
}));

// ═══════════════════════════════════════════════════════════════════
// 3. PER-PATIENT AUDIT TIMELINE
// ═══════════════════════════════════════════════════════════════════
// One ordered view across every table that records a decision about this
// patient, so a clinician (or a surveyor) can read the story instead of
// querying five screens.
careOpsRouter.get('/timeline/:mrn', authenticate, CLINICIAN, asyncHandler(async (req, res) => {
  const mrn = String(req.params.mrn).toUpperCase();
  if (!(await canAccessMrn(req, mrn))) return res.status(403).json({ error: 'Forbidden' });
  const limit = Math.min(parseInt(req.query.limit) || 200, 500);
  const events = [];

  const safeDecrypt = v => { try { return v ? decryptPHI(v) : null; } catch { return null; } };

  const audit = await db.prepare(
    "SELECT id, doctor_id, action, category, target_id, detail_enc, created_at FROM clinical_audit_log WHERE patient_mrn = ? ORDER BY created_at DESC LIMIT ?"
  ).all(mrn, limit);
  for (const r of audit) events.push({
    id: r.id, at: r.created_at, source: 'clinical_audit', action: r.action,
    category: r.category, actor: r.doctor_id, detail: safeDecrypt(r.detail_enc),
  });

  const cosign = await db.prepare(
    'SELECT * FROM co_signatures WHERE patient_mrn = ? ORDER BY requested_at DESC LIMIT ?'
  ).all(mrn, limit);
  for (const r of cosign) events.push({
    id: r.id, at: r.signed_at || r.requested_at, source: 'co_signature',
    action: `cosign.${r.kind}.${r.status}`, actor: r.signed_by || r.requested_by,
    detail: { summary: safeDecrypt(r.summary_enc), note: safeDecrypt(r.note_enc), reason: safeDecrypt(r.declined_reason_enc) },
  });

  const alerts = await db.prepare(
    'SELECT * FROM alerts WHERE patient_mrn = ? ORDER BY created_at DESC LIMIT ?'
  ).all(mrn, limit);
  for (const r of alerts) events.push({
    id: r.id, at: r.acked_at || r.created_at, source: 'alert', action: `alert.${r.status}`,
    actor: r.acked_by || null, severity: r.severity, detail: { rule: r.rule_key, message: r.message },
  });

  const chemo = await db.prepare(
    'SELECT * FROM chemo_cycles WHERE patient_mrn = ? ORDER BY updated_at DESC LIMIT ?'
  ).all(mrn, limit);
  for (const r of chemo) events.push({
    id: r.id, at: r.updated_at || r.created_at, source: 'chemo',
    action: 'chemo.cycle', actor: r.doctor_id,
    detail: { protocol: r.protocol_name, cycle: r.current_cycle, of: r.total_cycles, status: r.status },
  });

  const tb = await db.prepare(
    `SELECT c.*, s.scheduled_for, s.title FROM tumor_board_cases c
       JOIN tumor_board_sessions s ON s.id = c.session_id
      WHERE c.patient_mrn = ? ORDER BY COALESCE(c.decided_at, c.added_at) DESC LIMIT ?`
  ).all(mrn, limit);
  for (const r of tb) events.push({
    id: r.id, at: r.decided_at || r.added_at, source: 'tumor_board',
    action: r.decided_at ? 'tumor_board.decision' : 'tumor_board.queued', actor: r.decided_by || r.added_by,
    detail: { session: r.title, scheduledFor: r.scheduled_for, decision: safeDecrypt(r.decision_enc) },
  });

  const caregivers = await db.prepare(
    'SELECT * FROM caregiver_links WHERE patient_mrn = ? ORDER BY created_at DESC LIMIT ?'
  ).all(mrn, limit);
  for (const r of caregivers) events.push({
    id: r.id, at: r.revoked_at || r.created_at, source: 'caregiver',
    action: r.status === 'revoked' ? 'caregiver.revoked' : 'caregiver.granted', actor: r.consent_by,
    detail: { name: r.name, scopes: r.scopes, accessCount: r.access_count },
  });

  events.sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')));
  const counts = events.reduce((acc, e) => { acc[e.source] = (acc[e.source] || 0) + 1; return acc; }, {});
  res.json({ ok: true, mrn, total: events.length, counts, events: events.slice(0, limit) });
}));
