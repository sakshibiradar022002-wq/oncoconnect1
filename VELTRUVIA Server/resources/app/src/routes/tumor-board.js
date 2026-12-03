// ═══════════════════════════════════════════════════════════════════════
// TUMOR BOARD — sessions, frozen case snapshots, recorded consensus
// ═══════════════════════════════════════════════════════════════════════
// Free-text MDT notes already existed but nothing tied a decision to a
// meeting, a frozen picture of the record, or the clinician who recorded the
// consensus. This adds that chain: session → case (snapshot at add time) →
// decision (encrypted, attributed, timestamped). A later edit to the record
// cannot rewrite what the board actually saw.

import { Router } from 'express';
import { db, writeAudit } from '../db/index.js';
import { encryptPHI, decryptPHI, randomToken } from '../crypto.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/validate.js';
import { canAccessMrn } from './enhancements.js';

export const tumorBoardRouter = Router();
tumorBoardRouter.use(authenticate);

const CLINICIAN = requireRole('doctor', 'admin');
const STATUSES = new Set(['queued', 'discussed', 'decided', 'deferred', 'withdrawn']);
const nowIso = () => new Date().toISOString();

// The frozen summary: only the fields a board actually reads, and never the
// whole record — a snapshot is evidence, not a copy of the chart.
const SNAPSHOT_FIELDS = [
  'mrn', 'name', 'dob', 'diag', 'icd10', 'whoGrade', 'histology', 'histVariant',
  'primarySite', 'laterality', 'dateDiag', 'tnmT', 'tnmN', 'tnmM', 'tnmStage',
  'recist', 'lastAssess', 'targetLesions', 'newLesions', 'diseaseStatus',
  'ecog', 'kps', 'mmse', 'idh1', 'mgmt', 'codeletion', 'tert', 'atrx',
  'egfrmol', 'braf', 'h3k27m', 'cdkn2ab', 'ki67', 'phase',
];

// decryptPHI returns the decoded value: an object when the plaintext was
// stored as an object, a string when it was stored as JSON text. Handle both.
function decode(v) {
  const out = decryptPHI(v);
  if (out === null || out === undefined) return null;
  if (typeof out === 'string') { try { return JSON.parse(out); } catch { return null; } }
  return out;
}

async function readPatient(mrn) {
  const row = await db.prepare('SELECT owner_id, v_enc FROM kv_store WHERE k = ?').get('pat_' + mrn);
  if (!row) return null;
  const record = decode(row.v_enc);
  return record ? { ownerId: row.owner_id, record } : null;
}

function buildSnapshot(record) {
  const snap = {};
  for (const f of SNAPSHOT_FIELDS) if (record[f] !== undefined && record[f] !== '') snap[f] = record[f];
  snap.allergies = (record.allergies || []).map(a => (typeof a === 'string' ? a : a.name)).filter(Boolean);
  snap.medications = (record.meds || []).filter(m => m && m.status === 'Active').map(m => m.name).filter(Boolean).slice(0, 20);
  snap.frozenAt = nowIso();
  return snap;
}

function sessionOut(r) {
  return {
    id: r.id, scheduledFor: r.scheduled_for, title: r.title, location: r.location,
    chair: r.chair, status: r.status, createdBy: r.created_by, createdAt: r.created_at,
    closedAt: r.closed_at, notes: r.notes_enc ? decryptPHI(r.notes_enc) : null,
  };
}
function caseOut(r, { withSnapshot = true } = {}) {
  return {
    id: r.id, sessionId: r.session_id, mrn: r.patient_mrn, question: r.question,
    status: r.status, position: r.position, addedBy: r.added_by, addedAt: r.added_at,
    decidedBy: r.decided_by, decidedAt: r.decided_at,
    decision: r.decision_enc ? decryptPHI(r.decision_enc) : null,
    snapshot: withSnapshot && r.snapshot_enc ? decode(r.snapshot_enc) : null,
  };
}

// ── Sessions ────────────────────────────────────────────────────────
tumorBoardRouter.post('/sessions', CLINICIAN, asyncHandler(async (req, res) => {
  const { scheduledFor, title, location, chair, notes } = req.body || {};
  if (!scheduledFor || !/^\d{4}-\d{2}-\d{2}$/.test(String(scheduledFor))) {
    return res.status(400).json({ error: 'scheduledFor must be YYYY-MM-DD' });
  }
  const id = randomToken(12);
  const ts = nowIso();
  await db.prepare(
    `INSERT INTO tumor_board_sessions (id, scheduled_for, title, location, chair, status, notes_enc, created_by, created_at)
     VALUES (?, ?, ?, ?, ?, 'planned', ?, ?, ?)`
  ).run(id, scheduledFor, String(title || 'Tumor Board').slice(0, 120),
    location ? String(location).slice(0, 120) : null, chair ? String(chair).slice(0, 120) : null,
    notes ? encryptPHI(String(notes)) : null, req.auth.subjectId, ts);

  await writeAudit({ actorId: req.auth.subjectId, actorRole: req.auth.role, action: 'tb.session.create', targetId: id, detail: { scheduledFor }, ip: req.ip });
  res.status(201).json({ ok: true, id });
}));

tumorBoardRouter.get('/sessions', CLINICIAN, asyncHandler(async (req, res) => {
  const status = req.query.status ? String(req.query.status) : null;
  const limit = Math.min(parseInt(req.query.limit) || 50, 200);
  let sql = `SELECT s.*, (SELECT COUNT(*) FROM tumor_board_cases c WHERE c.session_id = s.id) AS case_count
               FROM tumor_board_sessions s`;
  const params = [];
  if (status) { sql += ' WHERE s.status = ?'; params.push(status); }
  sql += ' ORDER BY s.scheduled_for DESC LIMIT ?';
  params.push(limit);
  const rows = await db.prepare(sql).all(...params);
  res.json({ ok: true, sessions: rows.map(r => ({ ...sessionOut(r), caseCount: Number(r.case_count) })) });
}));

tumorBoardRouter.get('/sessions/:id', CLINICIAN, asyncHandler(async (req, res) => {
  const s = await db.prepare('SELECT * FROM tumor_board_sessions WHERE id = ?').get(req.params.id);
  if (!s) return res.status(404).json({ error: 'Session not found' });
  const cases = await db.prepare('SELECT * FROM tumor_board_cases WHERE session_id = ? ORDER BY position, added_at').all(s.id);
  res.json({ ok: true, session: sessionOut(s), cases: cases.map(c => caseOut(c)) });
}));

tumorBoardRouter.post('/sessions/:id/status', CLINICIAN, asyncHandler(async (req, res) => {
  const status = String(req.body?.status || '');
  if (!['planned', 'open', 'closed', 'cancelled'].includes(status)) return res.status(400).json({ error: 'Unknown session status' });
  const s = await db.prepare('SELECT * FROM tumor_board_sessions WHERE id = ?').get(req.params.id);
  if (!s) return res.status(404).json({ error: 'Session not found' });

  await db.prepare(
    'UPDATE tumor_board_sessions SET status = ?, closed_at = ?, closed_by = ? WHERE id = ?'
  ).run(status, status === 'closed' ? nowIso() : null, status === 'closed' ? req.auth.subjectId : null, s.id);

  await writeAudit({ actorId: req.auth.subjectId, actorRole: req.auth.role, action: 'tb.session.' + status, targetId: s.id, detail: { from: s.status }, ip: req.ip });
  res.json({ ok: true, status });
}));

// ── Cases ───────────────────────────────────────────────────────────
tumorBoardRouter.post('/sessions/:id/cases', CLINICIAN, asyncHandler(async (req, res) => {
  const mrn = String(req.body?.mrn || '').toUpperCase();
  if (!mrn) return res.status(400).json({ error: 'mrn is required' });
  if (!(await canAccessMrn(req, mrn))) return res.status(403).json({ error: 'Forbidden' });

  const s = await db.prepare('SELECT * FROM tumor_board_sessions WHERE id = ?').get(req.params.id);
  if (!s) return res.status(404).json({ error: 'Session not found' });
  if (s.status === 'closed' || s.status === 'cancelled') return res.status(409).json({ error: `Session is ${s.status}` });

  const existing = await db.prepare(
    'SELECT id FROM tumor_board_cases WHERE session_id = ? AND patient_mrn = ?'
  ).get(s.id, mrn);
  if (existing) return res.status(409).json({ error: 'This patient is already on this session', caseId: existing.id });

  const patient = await readPatient(mrn);
  if (!patient) return res.status(404).json({ error: 'Patient record not found' });

  const count = await db.prepare('SELECT COUNT(*) AS n FROM tumor_board_cases WHERE session_id = ?').get(s.id);
  const id = randomToken(12);
  await db.prepare(
    `INSERT INTO tumor_board_cases (id, session_id, patient_mrn, question, snapshot_enc, status, position, added_by, added_at)
     VALUES (?, ?, ?, ?, ?, 'queued', ?, ?, ?)`
  ).run(id, s.id, mrn, req.body?.question ? String(req.body.question).slice(0, 500) : null,
    encryptPHI(JSON.stringify(buildSnapshot(patient.record))),
    Number(count?.n || 0), req.auth.subjectId, nowIso());

  // An open session is what adding a case means.
  if (s.status === 'planned') {
    await db.prepare("UPDATE tumor_board_sessions SET status = 'open' WHERE id = ?").run(s.id);
  }

  await writeAudit({ actorId: req.auth.subjectId, actorRole: req.auth.role, action: 'tb.case.add', targetId: mrn, detail: { sessionId: s.id, caseId: id }, ip: req.ip });
  res.status(201).json({ ok: true, id });
}));

tumorBoardRouter.patch('/cases/:caseId', CLINICIAN, asyncHandler(async (req, res) => {
  const c = await db.prepare('SELECT * FROM tumor_board_cases WHERE id = ?').get(req.params.caseId);
  if (!c) return res.status(404).json({ error: 'Case not found' });
  if (!(await canAccessMrn(req, c.patient_mrn))) return res.status(403).json({ error: 'Forbidden' });

  const status = req.body?.status ? String(req.body.status) : null;
  if (status && !STATUSES.has(status)) return res.status(400).json({ error: 'Unknown case status' });
  const decision = req.body?.decision !== undefined ? String(req.body.decision) : null;
  if (status === 'decided' && !decision && !c.decision_enc) {
    return res.status(400).json({ error: 'A recorded decision is required before marking a case decided' });
  }

  const decided = status === 'decided' || (decision !== null && !status);
  await db.prepare(
    `UPDATE tumor_board_cases
        SET status = ?, decision_enc = ?, decided_by = ?, decided_at = ?, question = ?
      WHERE id = ?`
  ).run(
    status || c.status,
    decision !== null ? encryptPHI(decision) : c.decision_enc,
    decided ? req.auth.subjectId : c.decided_by,
    decided ? nowIso() : c.decided_at,
    req.body?.question !== undefined ? String(req.body.question).slice(0, 500) : c.question,
    c.id,
  );

  await writeAudit({
    actorId: req.auth.subjectId, actorRole: req.auth.role,
    action: 'tb.case.' + (status || 'update'), targetId: c.patient_mrn,
    detail: { caseId: c.id, sessionId: c.session_id, decided }, ip: req.ip,
  });
  const fresh = await db.prepare('SELECT * FROM tumor_board_cases WHERE id = ?').get(c.id);
  res.json({ ok: true, case: caseOut(fresh) });
}));

// Every board decision recorded for one patient — the "why" behind the plan.
tumorBoardRouter.get('/patients/:mrn', CLINICIAN, asyncHandler(async (req, res) => {
  const mrn = String(req.params.mrn).toUpperCase();
  if (!(await canAccessMrn(req, mrn))) return res.status(403).json({ error: 'Forbidden' });
  const rows = await db.prepare(
    `SELECT c.*, s.scheduled_for, s.title AS session_title, s.chair AS session_chair
       FROM tumor_board_cases c
       JOIN tumor_board_sessions s ON s.id = c.session_id
      WHERE c.patient_mrn = ?
      ORDER BY s.scheduled_for DESC`
  ).all(mrn);
  res.json({
    ok: true,
    cases: rows.map(r => ({ ...caseOut(r), scheduledFor: r.scheduled_for, sessionTitle: r.session_title, chair: r.session_chair })),
  });
}));
