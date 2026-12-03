// Clinical scoring tests — RECIST 1.1, TNM grouping, WHO CNS 2021
// integrated diagnosis, MMSE trend and alert-rule evaluation.
//
// Scope: the shipped pure module, imported exactly as the server does.
// No DB, no network, no source modification.

import { test } from 'node:test';
import assert from 'node:assert/strict';

const mod = await import(
  new URL('../VELTRUVIA Server/resources/app/src/clinical/scoring.js', import.meta.url)
);
const {
  recistAssessment, tnmStage, whoCns2021, mmseTrend,
  evaluateAlertRules, DEFAULT_ALERT_RULES,
} = mod;

// ── RECIST 1.1 ──────────────────────────────────────────────────────────
test('RECIST: no baseline is not evaluable, never a guessed category', () => {
  const r = recistAssessment({ currentSum: 30 });
  assert.equal(r.category, 'NE');
  assert.match(r.reason, /baseline/i);
});

test('RECIST: unchanged sum is stable disease', () => {
  const r = recistAssessment({ baselineSum: 40, currentSum: 40 });
  assert.equal(r.category, 'SD');
  assert.equal(r.pctFromBaseline, 0);
});

test('RECIST: ≥30% shrinkage from baseline is partial response', () => {
  const r = recistAssessment({ baselineSum: 40, currentSum: 24 });
  assert.equal(r.category, 'PR');
  assert.equal(r.pctFromBaseline, -40);
});

test('RECIST: complete response requires a zero sum and no new lesions', () => {
  assert.equal(recistAssessment({ baselineSum: 40, currentSum: 0 }).category, 'CR');
  assert.equal(recistAssessment({ baselineSum: 40, currentSum: 0, newLesions: true }).category, 'PD');
});

test('RECIST: ≥20% rise from nadir with ≥5 mm is progressive disease', () => {
  const r = recistAssessment({ baselineSum: 40, currentSum: 50 });
  assert.equal(r.category, 'PD');
  assert.equal(r.nadirSum, 40);
  assert.equal(r.pctFromNadir, 25);
});

test('RECIST: ≥20% rise below the 5 mm absolute floor is not progressive disease', () => {
  // 10 mm → 12.5 mm is +25% but only +2.5 mm.
  const r = recistAssessment({ baselineSum: 10, currentSum: 12.5 });
  assert.equal(r.category, 'SD');
  assert.match(r.reason, /5 mm/);
});

test('RECIST: nadir comes from the smallest prior measurement, not the baseline', () => {
  // Baseline 40, nadir 20, now 25 → +25% from nadir and +5 mm → PD.
  const r = recistAssessment({ baselineSum: 40, priorSums: [20], currentSum: 25 });
  assert.equal(r.nadirSum, 20);
  assert.equal(r.category, 'PD');
});

test('RECIST: any new lesion is progressive disease regardless of size', () => {
  const r = recistAssessment({ baselineSum: 40, currentSum: 20, newLesions: 'Present' });
  assert.equal(r.category, 'PD');
});

// ── TNM ─────────────────────────────────────────────────────────────────
test('TNM: refuses to stage CNS tumours and says why', () => {
  const r = tnmStage({ t: 'T2', n: 'N0', m: 'M0' });
  assert.equal(r.applicable, false);
  assert.equal(r.stage, null);
  assert.match(r.reason, /WHO CNS 2021/);
});

test('TNM: M1 is stage IV in every AJCC grouping', () => {
  const r = tnmStage({ t: 'T1', n: 'N0', m: 'M1', site: 'lung' });
  assert.equal(r.stage, 'IV');
});

test('TNM: T2 N0 M0 groups to stage I for a solid tumour', () => {
  assert.equal(tnmStage({ t: 'T2', n: 'N0', m: 'M0', site: 'lung' }).stage, 'I');
});

test('TNM: an X category blocks staging instead of guessing', () => {
  const r = tnmStage({ t: 'TX', n: 'N0', m: 'M0', site: 'lung' });
  assert.equal(r.stage, null);
  assert.equal(r.confidence, 'low');
});

// ── WHO CNS 2021 ────────────────────────────────────────────────────────
test('WHO: H3 K27M-altered midline glioma is grade 4', () => {
  const r = whoCns2021({ idh1: 'Wild-type', h3k27m: 'Mutant', codeletion: 'Intact' });
  assert.match(r.diagnosis, /Diffuse midline glioma, H3 K27-altered/);
  assert.equal(r.grade, 4);
});

test('WHO: IDH-mutant + 1p/19q co-deleted is oligodendroglioma', () => {
  const r = whoCns2021({
    idh1: 'Mutant R132H', codeletion: 'Co-deleted', atrx: 'Retained', h3k27m: 'Wild-type', whoGrade: 'WHO Grade II',
  });
  assert.match(r.diagnosis, /Oligodendroglioma, IDH-mutant and 1p\/19q-codeleted/);
  assert.equal(r.grade, 2);
});

test('WHO: IDH-mutant with intact 1p/19q is astrocytoma, IDH-mutant', () => {
  const r = whoCns2021({
    idh1: 'Mutant R132H', codeletion: 'Intact', atrx: 'Lost', h3k27m: 'Wild-type', whoGrade: 'WHO Grade III',
  });
  assert.match(r.diagnosis, /Astrocytoma, IDH-mutant/);
  assert.equal(r.grade, 3);
});

test('WHO: CDKN2A/B homozygous deletion upgrades an IDH-mutant astrocytoma to grade 4', () => {
  const r = whoCns2021({
    idh1: 'Mutant (Other)', codeletion: 'Intact', h3k27m: 'Wild-type', cdkn2ab: 'Homozygous Deletion',
  });
  assert.equal(r.grade, 4);
  assert.match(r.notes.join(' '), /CDKN2A\/B/);
});

test('WHO: IDH-wildtype with TERT mutation is glioblastoma, grade 4', () => {
  const r = whoCns2021({
    idh1: 'Wild-type', codeletion: 'Intact', h3k27m: 'Wild-type', tert: 'Mutant C228T',
  });
  assert.match(r.diagnosis, /Glioblastoma, IDH-wildtype/);
  assert.equal(r.grade, 4);
});

test('WHO: IDH-wildtype with no molecular support returns no diagnosis and names the missing markers', () => {
  const r = whoCns2021({
    idh1: 'Wild-type', codeletion: 'Intact', h3k27m: 'Wild-type', tert: 'Wild-type', egfrmol: 'Not Amplified',
  });
  assert.equal(r.diagnosis, null);
  assert.ok(r.missing.some(m => /TERT/.test(m)));
  assert.ok(r.missing.some(m => /EGFR/.test(m)));
});

test('WHO: pending markers produce no diagnosis', () => {
  const r = whoCns2021({});
  assert.equal(r.diagnosis, null);
  assert.equal(r.confidence, 'low');
  assert.ok(r.missing.length > 0);
});

// ── MMSE trend ──────────────────────────────────────────────────────────
test('MMSE: a ≥3 point fall is flagged as decline', () => {
  const r = mmseTrend([
    { date: '2026-01-10', score: 28 },
    { date: '2026-09-10', score: 24 },
  ]);
  assert.equal(r.flag, 'decline');
  assert.equal(r.delta, -4);
});

test('MMSE: a 2 point fall is within the meaningful-change threshold', () => {
  const r = mmseTrend([
    { date: '2026-01-10', score: 28 },
    { date: '2026-09-10', score: 26 },
  ]);
  assert.equal(r.flag, 'stable');
});

test('MMSE: one score cannot establish a trend', () => {
  const r = mmseTrend([{ date: '2026-01-10', score: 27 }]);
  assert.equal(r.flag, 'insufficient');
  assert.equal(r.latest.score, 27);
});

test('MMSE: out-of-range and undated scores are ignored', () => {
  const r = mmseTrend([
    { date: '2026-01-10', score: 99 },
    { score: 20 },
    { date: '2026-02-10', score: 25 },
  ]);
  assert.equal(r.latest.score, 25);
  assert.equal(r.flag, 'insufficient');
});

// ── Alert rules ─────────────────────────────────────────────────────────
const NOW = new Date('2026-12-02T12:00:00.000Z');

test('alerts: low ANC fires as critical', () => {
  const fired = evaluateAlertRules({ anc: [{ date: '2026-12-01', value: 0.8 }] }, DEFAULT_ALERT_RULES, NOW);
  assert.equal(fired.length, 1);
  assert.equal(fired[0].ruleKey, 'anc_critical');
  assert.equal(fired[0].severity, 'critical');
});

test('alerts: normal ANC does not fire', () => {
  const fired = evaluateAlertRules({ anc: [{ date: '2026-12-01', value: 2.4 }] }, DEFAULT_ALERT_RULES, NOW);
  assert.equal(fired.length, 0);
});

test('alerts: a new seizure fires immediately', () => {
  const fired = evaluateAlertRules({ seizures: [{ date: '2026-12-01', value: 1 }] }, DEFAULT_ALERT_RULES, NOW);
  assert.equal(fired.length, 1);
  assert.equal(fired[0].ruleKey, 'seizure_new');
});

test('alerts: values outside the rule window do not fire', () => {
  // 10 mm ANC twelve days ago, window is 7 days.
  const fired = evaluateAlertRules({ anc: [{ date: '2026-11-20', value: 0.5 }] }, DEFAULT_ALERT_RULES, NOW);
  assert.equal(fired.length, 0);
});

test('alerts: a 4 point MMSE fall over 6 months fires the decline rule', () => {
  const fired = evaluateAlertRules({
    mmse: [{ date: '2026-07-01', score: 28 }, { date: '2026-11-25', score: 24 }],
  }, DEFAULT_ALERT_RULES, NOW);
  assert.equal(fired.length, 1);
  assert.equal(fired[0].ruleKey, 'mmse_decline');
});

test('alerts: >10% weight loss fires the weight rule', () => {
  const fired = evaluateAlertRules({
    weight: [{ date: '2026-10-01', value: 80 }, { date: '2026-11-25', value: 70 }],
  }, DEFAULT_ALERT_RULES, NOW);
  assert.equal(fired.length, 1);
  assert.equal(fired[0].ruleKey, 'weight_loss');
});

test('alerts: critical rules sort ahead of warnings', () => {
  const fired = evaluateAlertRules({
    temperature: [{ date: '2026-12-01', value: 38.6 }],
    anc: [{ date: '2026-12-01', value: 0.4 }],
  }, DEFAULT_ALERT_RULES, NOW);
  assert.equal(fired[0].severity, 'critical');
  assert.equal(fired[fired.length - 1].severity, 'warning');
});

test('alerts: inactive rules never fire', () => {
  const rules = DEFAULT_ALERT_RULES.map(r => (r.key === 'anc_critical' ? { ...r, active: false } : r));
  const fired = evaluateAlertRules({ anc: [{ date: '2026-12-01', value: 0.2 }] }, rules, NOW);
  assert.equal(fired.length, 0);
});
