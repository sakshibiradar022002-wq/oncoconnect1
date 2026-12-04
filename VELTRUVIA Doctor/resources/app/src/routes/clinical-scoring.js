// ═══════════════════════════════════════════════════════════════════════
// CLINICAL DECISION SUPPORT — scoring, co-signatures, alerting
// ═══════════════════════════════════════════════════════════════════════
// Three related gaps closed in one surface:
//   1. The record stored RECIST/TNM/MMSE/molecular inputs but computed
//      nothing from them — /score/* turns those inputs into a checked
//      conclusion with its reasoning attached.
//   2. High-risk plans (chemotherapy protocols above all) had no second-
//      clinician attestation — /cosign/* adds a real queue with a
//      distinct-signer rule.
//   3. Trend data was collected but never alerted on — /alerts/* evaluates
//      rules on write and stores one deduped alert per rule per day.
//
// Every response carries `reason` or `message` so the UI can show its
// working instead of asserting a conclusion.
// ═══════════════════════════════════════════════════════════════════════

import { Router } from 'express';
import { db, writeAudit } from '../db/index.js';
import { encryptPHI, decryptPHI, randomToken } from '../crypto.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/validate.js';
import { notifySubject } from '../push.js';
import {
  recistAssessment, tnmStage, whoCns2021, mmseTrend,
  evaluateAlertRules, DEFAULT_ALERT_RULES,
} from '../clinical/scoring.js';

export const clinicalScoringRouter = Router();
clinicalScoringRouter.use(authenticate);

const CLINICIAN = requireRole('doctor', 'admin');
const COSIGN_KINDS = new Set(['chemo_protocol', 'chemo_cycle', 'controlled_rx', 'clinical_note']);
const nowIso = () => new Date().toISOString();

function bad(res, status, error) {
  return res.status(status).json({ ok: false, error });
}

// ═══════════════════════════════════════════════════════════════════
// 1. CALCULATORS
// ═══════════════════════════════════════════════════════════════════

// RECIST 1.1 target-lesion response.
clinicalScoringRouter.post('/score/recist', CLINICIAN, (req, res) => {
  const result = recistAssessment(req.body || {});
  res.json({ ok: true, ...result });
});

// TNM grouping. Refuses to stage CNS tumours (WHO grade is the standard).
clinicalScoringRouter.post('/score/tnm', CLINICIAN, (req, res) => {
  const result = tnmStage(req.body || {});
  res.json({ ok: true, ...result });
});

// WHO CNS 2021 integrated diagnosis suggestion from the molecular panel.
clinicalScoringRouter.post('/score/who2021', CLINICIAN, (req, res) => {
  const result = whoCns2021(req.body || {});
  res.json({ ok: true, ...result });
});

// MMSE trend with a meaningful-change threshold.
clinicalScoringRouter.post('/score/mmse-trend', CLINICIAN, (req, res) => {
  const result = mmseTrend(req.body?.series || [], { threshold: req.body?.threshold });
  res.json({ ok: true, ...result });
});

// ═══════════════════════════════════════════════════════════════════
// 2. CO-SIGNATURES
// ═══════════════════════════════════════════════════════════════════

// Request a second-clinician signature for a high-risk target.
clinicalScoringRouter.post('/cosign', CLINICIAN, asyncHandler(async (req, res) => {
  const { kind, refId, mrn, summary } = req.body || {};
  if (!COSIGN_KINDS.has(kind)) return bad(res, 400, 'Unknown co-signature kind');
  if (!refId || !mrn) return bad(res, 400, 'refId and mrn are required');

  const existing = await db.prepare(
    "SELECT id FROM co_signatures WHERE kind = ? AND ref_id = ? AND status = 'pending'"
  ).get(kind, refId);

  if (existing) {
    await db.prepare(
      'UPDATE co_signatures SET summary_enc = ?, updated_at = ? WHERE id = ?'
    ).run(summary ? encryptPHI(summary) : null, nowIso(), existing.id);
    return res.json({ ok: true, id: existing.id, status: 'pending', reused: true });
  }

  const id = randomToken(12);
  const ts = nowIso();
  await db.prepare(
    `INSERT INTO co_signatures
       (id, kind, ref_id, patient_mrn, requested_by, requested_at, summary_enc, status, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?)`
  ).run(id, kind, refId, String(mrn).toUpperCase(), req.auth.subjectId, ts,
    summary ? encryptPHI(summary) : null, ts);

  await writeAudit({
    actorId: req.auth.subjectId, actorRole: req.auth.role,
    action: 'cosign.request', targetId: `${kind}:${refId}`,
    detail: `Co-signature requested (${kind}) for ${mrn}`, ip: req.ip,
  });

  res.status(201).json({ ok: true, id, status: 'pending' });
}));

// The queue: what is waiting for this clinician to sign.
clinicalScoringRouter.get('/cosign/pending', CLINICIAN, asyncHandler(async (req, res) => {
  const mine = String(req.query.mine || '') === '1';
  const mrn = req.query.mrn ? String(req.query.mrn).toUpperCase() : null;
  const limit = Math.min(parseInt(req.query.limit) || 100, 200);

  let sql = `SELECT c.*, u.email AS requested_by_email
               FROM co_signatures c
               LEFT JOIN users u ON u.id = c.requested_by
              WHERE c.status = 'pending'`;
  const params = [];
  if (mine) { sql += ' AND c.requested_by != ?'; params.push(req.auth.subjectId); }
  if (mrn) { sql += ' AND c.patient_mrn = ?'; params.push(mrn); }
  sql += ' ORDER BY c.requested_at ASC LIMIT ?';
  params.push(limit);

  const rows = await db.prepare(sql).all(...params);
  res.json({
    ok: true,
    total: rows.length,
    requests: rows.map(r => ({
      id: r.id, kind: r.kind, refId: r.ref_id, mrn: r.patient_mrn,
      requestedBy: r.requested_by, requestedByEmail: r.requested_by_email,
      requestedAt: r.requested_at,
      summary: r.summary_enc ? decryptPHI(r.summary_enc) : null,
      canSign: r.requested_by !== req.auth.subjectId,
    })),
  });
}));

// Current state of the request(s) for one target.
clinicalScoringRouter.get('/cosign/status/:kind/:refId', CLINICIAN, asyncHandler(async (req, res) => {
  const { kind, refId } = req.params;
  const rows = await db.prepare(
    'SELECT * FROM co_signatures WHERE kind = ? AND ref_id = ? ORDER BY requested_at DESC LIMIT 5'
  ).all(kind, refId);
  const latest = rows[0] || null;
  res.json({
    ok: true,
    status: latest ? latest.status : 'none',
    coSigned: latest ? latest.status === 'signed' : false,
    requests: rows.map(r => ({
      id: r.id, status: r.status, requestedBy: r.requested_by, requestedAt: r.requested_at,
      signedBy: r.signed_by, signedAt: r.signed_at,
      note: r.note_enc ? decryptPHI(r.note_enc) : null,
      declinedReason: r.declined_reason_enc ? decryptPHI(r.declined_reason_enc) : null,
    })),
  });
}));

// Sign. A clinician may not sign their own request — that is the point.
clinicalScoringRouter.post('/cosign/:id/sign', CLINICIAN, asyncHandler(async (req, res) => {
  const row = await db.prepare('SELECT * FROM co_signatures WHERE id = ?').get(req.params.id);
  if (!row) return bad(res, 404, 'Co-signature request not found');
  if (row.status !== 'pending') return bad(res, 409, `Request already ${row.status}`);
  if (row.requested_by === req.auth.subjectId) {
    return bad(res, 409, 'A co-signature must come from a different clinician');
  }

  const ts = nowIso();
  await db.prepare(
    "UPDATE co_signatures SET status = 'signed', signed_by = ?, signed_at = ?, note_enc = ?, updated_at = ? WHERE id = ?"
  ).run(req.auth.subjectId, ts, req.body?.note ? encryptPHI(String(req.body.note)) : null, ts, row.id);

  await writeAudit({
    actorId: req.auth.subjectId, actorRole: req.auth.role,
    action: 'cosign.sign', targetId: `${row.kind}:${row.ref_id}`,
    detail: `Co-signed ${row.kind} for ${row.patient_mrn}`, ip: req.ip,
  });

  // Tell the requester it went through.
  try {
    await notifySubject(row.requested_by, {
      title: 'Co-signature completed',
      body: `${row.patient_mrn}: ${row.kind.replace(/_/g, ' ')} was co-signed.`,
      url: '/',
    });
  } catch { /* push is best-effort */ }

  res.json({ ok: true, id: row.id, status: 'signed', signedBy: req.auth.subjectId, signedAt: ts });
}));

clinicalScoringRouter.post('/cosign/:id/decline', CLINICIAN, asyncHandler(async (req, res) => {
  const row = await db.prepare('SELECT * FROM co_signatures WHERE id = ?').get(req.params.id);
  if (!row) return bad(res, 404, 'Co-signature request not found');
  if (row.status !== 'pending') return bad(res, 409, `Request already ${row.status}`);

  const reason = String(req.body?.reason || '').trim();
  if (!reason) return bad(res, 400, 'A reason is required to decline');

  const ts = nowIso();
  await db.prepare(
    "UPDATE co_signatures SET status = 'declined', signed_by = ?, signed_at = ?, declined_reason_enc = ?, updated_at = ? WHERE id = ?"
  ).run(req.auth.subjectId, ts, encryptPHI(reason), ts, row.id);

  await writeAudit({
    actorId: req.auth.subjectId, actorRole: req.auth.role,
    action: 'cosign.decline', targetId: `${row.kind}:${row.ref_id}`,
    detail: `Declined ${row.kind} for ${row.patient_mrn}: ${reason}`, ip: req.ip,
  });

  res.json({ ok: true, id: row.id, status: 'declined' });
}));

// ═══════════════════════════════════════════════════════════════════
// 3. ALERTS
// ═══════════════════════════════════════════════════════════════════

clinicalScoringRouter.get('/alerts/rules', CLINICIAN, asyncHandler(async (req, res) => {
  const rows = await db.prepare('SELECT * FROM alert_rules ORDER BY severity, key').all();
  res.json({ ok: true, rules: rows });
}));

clinicalScoringRouter.put('/alerts/rules/:key', requireRole('admin'), asyncHandler(async (req, res) => {
  const { threshold, windowDays, severity, active } = req.body || {};
  const row = await db.prepare('SELECT * FROM alert_rules WHERE key = ?').get(req.params.key);
  if (!row) return bad(res, 404, 'Unknown alert rule');

  await db.prepare(
    'UPDATE alert_rules SET threshold = ?, window_days = ?, severity = ?, active = ?, updated_at = ? WHERE key = ?'
  ).run(
    threshold === undefined ? row.threshold : Number(threshold),
    windowDays === undefined ? row.window_days : Number(windowDays),
    severity === undefined ? row.severity : String(severity),
    active === undefined ? row.active : (active ? 1 : 0),
    nowIso(), req.params.key,
  );

  await writeAudit({
    actorId: req.auth.subjectId, actorRole: req.auth.role,
    action: 'alert_rule.update', targetId: req.params.key,
    detail: JSON.stringify({ threshold, windowDays, severity, active }), ip: req.ip,
  });

  res.json({ ok: true, key: req.params.key });
}));

// Open alerts, newest first.
clinicalScoringRouter.get('/alerts', CLINICIAN, asyncHandler(async (req, res) => {
  const status = String(req.query.status || 'open');
  const mrn = req.query.mrn ? String(req.query.mrn).toUpperCase() : null;
  const limit = Math.min(parseInt(req.query.limit) || 100, 500);

  let sql = 'SELECT * FROM alerts WHERE status = ?';
  const params = [status];
  if (mrn) { sql += ' AND patient_mrn = ?'; params.push(mrn); }
  sql += ' ORDER BY created_at DESC LIMIT ?';
  params.push(limit);

  const rows = await db.prepare(sql).all(...params);
  res.json({ ok: true, alerts: rows });
}));

clinicalScoringRouter.post('/alerts/:id/ack', CLINICIAN, asyncHandler(async (req, res) => {
  const row = await db.prepare('SELECT * FROM alerts WHERE id = ?').get(req.params.id);
  if (!row) return bad(res, 404, 'Alert not found');
  if (row.status !== 'open') return bad(res, 409, `Alert already ${row.status}`);

  const status = String(req.body?.status || 'acknowledged') === 'dismissed' ? 'dismissed' : 'acknowledged';
  const ts = nowIso();
  await db.prepare(
    'UPDATE alerts SET status = ?, acked_by = ?, acked_at = ?, ack_note_enc = ? WHERE id = ?'
  ).run(status, req.auth.subjectId, ts,
    req.body?.note ? encryptPHI(String(req.body.note)) : null, row.id);

  await writeAudit({
    actorId: req.auth.subjectId, actorRole: req.auth.role,
    action: `alert.${status}`, targetId: row.id,
    detail: `${row.rule_key} (${row.patient_mrn})`, ip: req.ip,
  });

  res.json({ ok: true, id: row.id, status });
}));

// Evaluate rules against a metrics payload and persist what fires.
// metrics: { anc: [{date, value}], mmse: [{date, score}], ... }
clinicalScoringRouter.post('/alerts/evaluate', CLINICIAN, asyncHandler(async (req, res) => {
  const mrn = String(req.body?.mrn || '').toUpperCase();
  const metrics = req.body?.metrics;
  if (!mrn) return bad(res, 400, 'mrn is required');
  if (!metrics || typeof metrics !== 'object' || Array.isArray(metrics)) {
    return bad(res, 400, 'metrics must be an object of { metric: [{date, value}] }');
  }

  const ruleRows = await db.prepare('SELECT * FROM alert_rules').all();
  const rules = ruleRows.length
    ? ruleRows.map(r => ({
        key: r.key, label: r.label, metric: r.metric, operator: r.operator,
        threshold: r.threshold, windowDays: r.window_days, severity: r.severity,
        active: Number(r.active) === 1,
      }))
    : DEFAULT_ALERT_RULES;

  const fired = evaluateAlertRules(metrics, rules, new Date());
  const persist = req.body?.persist !== false;
  const day = nowIso().slice(0, 10);
  const stored = [];

  for (const a of fired) {
    if (!persist) { stored.push({ ...a, persisted: false }); continue; }
    const id = randomToken(12);
    const dedupe = `${a.ruleKey}|${mrn}|${day}`;
    await db.prepare(
      `INSERT INTO alerts
         (id, rule_key, patient_mrn, severity, metric, value, message, observed_at, status, dedupe_key, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'open', ?, ?)
       ON CONFLICT(dedupe_key) DO UPDATE SET
         value = excluded.value, message = excluded.message, severity = excluded.severity`
    ).run(id, a.ruleKey, mrn, a.severity, a.metric, a.value, a.message, a.observedAt || null, dedupe, nowIso());
    stored.push({ ...a, persisted: true, dedupeKey: dedupe });

    if (a.severity === 'critical') {
      try {
        await notifySubject(req.auth.subjectId, {
          title: `Critical alert — ${mrn}`,
          body: a.message,
          url: '/',
        });
      } catch { /* push is best-effort */ }
      await writeAudit({
        actorId: req.auth.subjectId, actorRole: req.auth.role,
        action: 'alert.raise_critical', targetId: mrn,
        detail: `${a.ruleKey}: ${a.message}`, ip: req.ip,
      });
    }
  }

  res.json({ ok: true, mrn, evaluated: rules.length, fired: stored });
}));
