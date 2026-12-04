// ═══════════════════════════════════════════════════════════════════════
// CLINICAL SCORING — pure functions, no DB, no PHI, fully unit-testable.
// ═══════════════════════════════════════════════════════════════════════
// Why this module exists: the record form already captures the inputs for
// RECIST, TNM, MMSE and the WHO CNS 2021 molecular panel, but nothing ever
// *computed* anything from them — a clinician picked the category by hand
// and the system could not disagree. These functions make the stored data
// do work: derive the RECIST category from the measured sums, derive the
// integrated WHO diagnosis from the molecular panel, and flag a meaningful
// MMSE decline.
//
// Deliberate design rules:
//   1. Never invent a value. When the inputs cannot support a conclusion,
//      return category 'NE' / grade null plus the list of missing markers.
//   2. Never overrule the clinician silently. Every result carries a
//      `reason` string and a `confidence` so the UI can show its working.
//   3. No CNS TNM stage is fabricated. AJCC TNM does not stage CNS
//      tumours; tnmStage() says so instead of printing "Stage IIA".
// ═══════════════════════════════════════════════════════════════════════

const num = v => {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

// The record stores grades as display strings ("WHO Grade III"), so accept
// both a number and that label instead of silently returning null.
const ROMAN_GRADE = { i: 1, ii: 2, iii: 3, iv: 4 };
const parseGrade = v => {
  if (v === null || v === undefined || v === '') return null;
  const n = num(v);
  if (n !== null) return n;
  const m = String(v).toLowerCase().match(/\b(iv|iii|ii|i)\b/);
  return m ? ROMAN_GRADE[m[1]] : null;
};

// ── RECIST 1.1 ──────────────────────────────────────────────────────
// Target-lesion response from the sum of diameters (mm).
//   CR  sum 0, no new lesions
//   PR  ≥30% decrease from baseline
//   PD  ≥20% increase from nadir AND ≥5 mm absolute increase,
//       or any new lesion, or unequivocal non-target progression
//   SD  neither PR nor PD
// Ref: Eisenhauer et al., Eur J Cancer 2009;45:228-247.
export function recistAssessment(input = {}) {
  const baselineSum = num(input.baselineSum);
  const currentSum = num(input.currentSum);
  const newLesions = input.newLesions === true || input.newLesions === 'Present';
  const nonTargetProgression = input.nonTargetProgression === true;
  const prior = Array.isArray(input.priorSums) ? input.priorSums.map(num).filter(v => v !== null) : [];

  if (baselineSum === null || baselineSum <= 0) {
    return {
      category: 'NE', label: 'Not evaluable', colour: 'dim', confidence: 'low',
      reason: 'No baseline sum of target lesions recorded — RECIST needs a baseline measurement.',
      pctFromBaseline: null, pctFromNadir: null, nadirSum: null,
    };
  }
  if (currentSum === null || currentSum < 0) {
    return {
      category: 'NE', label: 'Not evaluable', colour: 'dim', confidence: 'low',
      reason: 'No current sum of target lesions recorded.',
      pctFromBaseline: null, pctFromNadir: null, nadirSum: null,
    };
  }

  const nadirSum = Math.min(baselineSum, currentSum, ...prior);
  const pctFromBaseline = ((currentSum - baselineSum) / baselineSum) * 100;
  const pctFromNadir = ((currentSum - nadirSum) / nadirSum) * 100;
  const round = n => Math.round(n * 10) / 10;
  const base = { pctFromBaseline: round(pctFromBaseline), pctFromNadir: round(pctFromNadir), nadirSum };

  if (nonTargetProgression) {
    return { ...base, category: 'PD', label: 'Progressive disease', colour: 'red', confidence: 'high',
      reason: 'Unequivocal progression of non-target lesions.' };
  }
  if (newLesions) {
    return { ...base, category: 'PD', label: 'Progressive disease', colour: 'red', confidence: 'high',
      reason: 'One or more new lesions appeared — progressive disease by definition.' };
  }
  if (currentSum === 0) {
    return { ...base, category: 'CR', label: 'Complete response', colour: 'green', confidence: 'high',
      reason: 'All target lesions resolved (sum of diameters 0) with no new lesions.' };
  }
  if (pctFromNadir >= 20 && (currentSum - nadirSum) >= 5) {
    return { ...base, category: 'PD', label: 'Progressive disease', colour: 'red', confidence: 'high',
      reason: `Sum of diameters rose ${round(pctFromNadir)}% from the nadir (${nadirSum} mm → ${currentSum} mm, ≥20% and ≥5 mm).` };
  }
  if (pctFromBaseline <= -30) {
    return { ...base, category: 'PR', label: 'Partial response', colour: 'blue', confidence: 'high',
      reason: `Sum of diameters fell ${round(Math.abs(pctFromBaseline))}% from baseline (≥30% required).` };
  }
  // A ≥20% rise that misses the 5 mm absolute floor is NOT progressive disease.
  if (pctFromNadir >= 20 && (currentSum - nadirSum) < 5) {
    return { ...base, category: 'SD', label: 'Stable disease', colour: 'cyan', confidence: 'medium',
      reason: `Sum rose ${round(pctFromNadir)}% from nadir but by less than the 5 mm absolute floor — not progressive disease.` };
  }
  return { ...base, category: 'SD', label: 'Stable disease', colour: 'cyan', confidence: 'high',
    reason: `Sum is ${round(Math.abs(pctFromBaseline))}% ${pctFromBaseline <= 0 ? 'below' : 'above'} baseline: neither ≥30% shrinkage nor ≥20% growth.` };
}

// ── TNM staging ─────────────────────────────────────────────────────
// Generic AJCC-style grouping for solid tumours where TNM applies.
// CNS tumours are deliberately not staged: WHO CNS 2021 grades them.
export function tnmStage(input = {}) {
  const t = String(input.t || '').toUpperCase();
  const n = String(input.n || '').toUpperCase();
  const m = String(input.m || '').toUpperCase();
  const site = String(input.site || 'cns').toLowerCase();

  if (site === 'cns' || input.system === 'who-cns') {
    return {
      stage: null, applicable: false, confidence: 'high',
      reason: 'AJCC TNM does not stage central-nervous-system tumours. Use WHO CNS 2021 grade plus the integrated molecular diagnosis instead.',
    };
  }
  if (!t || !n || !m || /X$/.test(t) || /X$/.test(n) || /X$/.test(m)) {
    return {
      stage: null, applicable: true, confidence: 'low',
      reason: 'T, N and M must all be known (an X means the category could not be assessed).',
    };
  }
  if (m === 'M1') {
    return { stage: 'IV', applicable: true, confidence: 'high', reason: 'Distant metastasis (M1) is stage IV in every AJCC solid-tumour grouping.' };
  }
  const tNum = Number(t.replace(/[^0-9]/g, '')) || 0;
  const nNum = Number(n.replace(/[^0-9]/g, '')) || 0;

  if (tNum === 0 && nNum === 0) return { stage: '0', applicable: true, confidence: 'high', reason: 'T0 N0 M0 — no evidence of primary tumour or nodal disease.' };
  if (tNum <= 2 && nNum === 0) return { stage: 'I', applicable: true, confidence: 'medium', reason: 'Small primary (T1–T2) with no nodal disease (N0).' };
  if (tNum <= 2 && nNum === 1) return { stage: 'II', applicable: true, confidence: 'medium', reason: 'Small primary with limited nodal disease (N1).' };
  if (tNum === 3 && nNum === 0) return { stage: 'II', applicable: true, confidence: 'medium', reason: 'Locally advanced primary (T3) without nodal disease.' };
  if (nNum >= 2) return { stage: 'III', applicable: true, confidence: 'medium', reason: 'Regional nodal disease (N2–N3) places this at stage III or above.' };
  return { stage: 'III', applicable: true, confidence: 'low', reason: 'T4 or N1–N3 combination — stage III in the generic AJCC grouping; confirm against the site-specific table.' };
}

// ── WHO CNS 2021 integrated diagnosis ───────────────────────────────
// Adults, diffuse gliomas first (the population this EMR serves), plus the
// midline-glioma and BRAF rules that change management. Returns a suggested
// diagnosis, never a signed one.
export function whoCns2021(input = {}) {
  const s = v => String(v || '').trim().toLowerCase();
  const idh = s(input.idh1 ?? input.idh);
  const codel = s(input.codeletion ?? input['1p19q']);
  const atrx = s(input.atrx);
  const h3 = s(input.h3k27m);
  const tert = s(input.tert);
  const egfr = s(input.egfrmol ?? input.egfr);
  const braf = s(input.braf);
  const gradeInput = parseGrade(input.whoGrade ?? input.grade);
  const cdkn = s(input.cdkn2ab);

  const idhMutant = /mutant/.test(idh) && !/wild/.test(idh);
  const idhWild = /wild/.test(idh);
  const coDeleted = /co-?del/.test(codel);
  const coIntact = /intact/.test(codel);
  const atrxLost = /lost/.test(atrx);
  const h3Mutant = /mutant/.test(h3);
  const tertMutant = /mutant/.test(tert);
  const egfrAmp = /amplified/.test(egfr) && !/not/.test(egfr);
  const brafMutant = /mutant/.test(braf);
  const cdknHomDel = /homozygous/.test(cdkn);

  const pending = [];
  if (!idh || /pending|n\/a/.test(idh)) pending.push('IDH1/2');
  if (!codel || /pending|n\/a/.test(codel)) pending.push('1p/19q');
  if (!h3 || /pending|n\/a/.test(h3)) pending.push('H3 K27M');

  const note = 'Suggested only — the integrated diagnosis is confirmed by the treating neuro-pathologist and signed by the clinician.';

  if (h3Mutant) {
    return {
      diagnosis: 'Diffuse midline glioma, H3 K27-altered', grade: 4, confidence: 'high',
      missing: pending, notes: [note, 'H3 K27-altered diffuse midline gliomas are WHO grade 4 by definition.'],
    };
  }

  if (idhMutant && coDeleted) {
    const grade = gradeInput === 3 ? 3 : gradeInput === 2 ? 2 : null;
    return {
      diagnosis: 'Oligodendroglioma, IDH-mutant and 1p/19q-codeleted',
      grade, confidence: 'high', missing: [],
      notes: [
        note,
        'IDH-mutant + 1p/19q co-deletion defines oligodendroglioma; ATRX is typically retained.',
        grade ? `Grade ${grade} assigned from the entered grade.` : 'Grade 2 vs 3 needs mitotic count / microvascular proliferation — enter a grade to complete the diagnosis.',
      ],
    };
  }

  if (idhMutant && (coIntact || atrxLost || !codel)) {
    const grade = gradeInput === 4 || cdknHomDel ? 4 : gradeInput === 3 ? 3 : gradeInput === 2 ? 2 : null;
    return {
      diagnosis: 'Astrocytoma, IDH-mutant',
      grade, confidence: coIntact || atrxLost ? 'high' : 'medium',
      missing: coIntact || atrxLost ? [] : ['1p/19q (to exclude oligodendroglioma)'],
      notes: [
        note,
        cdknHomDel
          ? 'CDKN2A/B homozygous deletion upgrades an IDH-mutant astrocytoma to WHO grade 4.'
          : 'Grade 4 requires necrosis, microvascular proliferation or CDKN2A/B homozygous deletion.',
      ],
    };
  }

  if (idhWild && (tertMutant || egfrAmp)) {
    return {
      diagnosis: 'Glioblastoma, IDH-wildtype', grade: 4, confidence: 'high', missing: [],
      notes: [
        note,
        `IDH-wildtype diffuse astrocytic glioma with ${tertMutant ? 'TERT promoter mutation' : 'EGFR amplification'} meets the molecular criteria for glioblastoma, grade 4 — even without necrosis or microvascular proliferation.`,
      ],
    };
  }

  if (idhWild && brafMutant) {
    return {
      diagnosis: 'Diffuse glioma, IDH-wildtype with BRAF V600E — consider circumscribed astrocytic or glioneuronal tumour',
      grade: gradeInput || null, confidence: 'medium', missing: ['Histology review'],
      notes: [note, 'BRAF V600E in an IDH-wildtype tumour should prompt review for pleomorphic xanthoastrocytoma, ganglioglioma or pilocytic astrocytoma rather than glioblastoma.'],
    };
  }

  if (idhWild) {
    return {
      diagnosis: null, grade: gradeInput || null, confidence: 'low',
      missing: ['TERT promoter', 'EGFR amplification', 'Chromosome 7 gain / 10 loss'],
      notes: [
        note,
        'IDH-wildtype diffuse astrocytic glioma: glioblastoma can be diagnosed molecularly without histology, so TERT promoter, EGFR amplification and +7/−10 must be reported before this is called "astrocytoma, IDH-wildtype".',
      ],
    };
  }

  return {
    diagnosis: null, grade: gradeInput || null, confidence: 'low',
    missing: pending.length ? pending : ['IDH1/2', '1p/19q', 'H3 K27M'],
    notes: [note, 'Not enough molecular results yet to suggest an integrated diagnosis.'],
  };
}

// ── MMSE trend ──────────────────────────────────────────────────────
// A ≥3-point fall is the commonly used threshold for a clinically
// meaningful change in serial MMSE testing; we report both the raw delta
// and an annualised slope so a slow drift is visible.
export function mmseTrend(series = [], options = {}) {
  const threshold = num(options.threshold) ?? 3;
  const points = (Array.isArray(series) ? series : [])
    .map(p => ({ date: p.date ? String(p.date) : null, score: num(p.score) }))
    .filter(p => p.score !== null && p.score >= 0 && p.score <= 30)
    .map(p => ({ ...p, t: p.date ? Date.parse(p.date) : NaN }))
    .filter(p => Number.isFinite(p.t))
    .sort((a, b) => a.t - b.t);

  if (points.length === 0) {
    return { latest: null, previous: null, baseline: null, delta: null, annualisedChange: null, flag: 'none', reason: 'No dated MMSE scores recorded.' };
  }
  const latest = points[points.length - 1];
  const previous = points.length > 1 ? points[points.length - 2] : null;
  const baseline = points[0];
  const delta = previous ? latest.score - previous.score : null;
  const fromBaseline = latest.score - baseline.score;
  const years = (latest.t - baseline.t) / (365.25 * 24 * 3600 * 1000);
  const annualisedChange = years > 0.05 ? Math.round((fromBaseline / years) * 10) / 10 : null;

  let flag = 'insufficient';
  let reason = 'Only one dated score — a trend needs at least two.';
  if (previous) {
    if (delta <= -threshold) {
      flag = 'decline';
      reason = `Score fell ${Math.abs(delta)} points since the previous assessment (threshold ${threshold}).`;
    } else if (delta >= threshold) {
      flag = 'improved';
      reason = `Score rose ${delta} points since the previous assessment.`;
    } else {
      flag = 'stable';
      reason = `Change of ${delta} points is within the ${threshold}-point meaningful-change threshold.`;
    }
  }
  return {
    latest: { date: latest.date, score: latest.score },
    previous: previous ? { date: previous.date, score: previous.score } : null,
    baseline: { date: baseline.date, score: baseline.score },
    delta, fromBaseline, annualisedChange, flag, reason,
  };
}

// ── Alert rules ─────────────────────────────────────────────────────
// metrics: { anc: [{date, value}], platelets: [...], ... }
// rule:    { key, label, metric, operator, threshold, windowDays, severity }
// operator: lt | lte | gt | gte | decline
export const DEFAULT_ALERT_RULES = [
  { key: 'anc_critical', label: 'Neutropenia (ANC < 1.0)', metric: 'anc', operator: 'lt', threshold: 1.0, windowDays: 7, severity: 'critical' },
  { key: 'platelets_critical', label: 'Thrombocytopenia (platelets < 50)', metric: 'platelets', operator: 'lt', threshold: 50, windowDays: 7, severity: 'critical' },
  { key: 'hemoglobin_low', label: 'Anaemia (haemoglobin < 8.0)', metric: 'hemoglobin', operator: 'lt', threshold: 8.0, windowDays: 14, severity: 'warning' },
  { key: 'fever', label: 'Fever (≥ 38.3 °C)', metric: 'temperature', operator: 'gte', threshold: 38.3, windowDays: 3, severity: 'warning' },
  { key: 'hypoxemia', label: 'Hypoxaemia (SpO₂ < 92%)', metric: 'spo2', operator: 'lt', threshold: 92, windowDays: 3, severity: 'critical' },
  { key: 'seizure_new', label: 'New seizure recorded', metric: 'seizures', operator: 'gte', threshold: 1, windowDays: 7, severity: 'critical' },
  { key: 'mmse_decline', label: 'MMSE decline ≥ 3 points', metric: 'mmse', operator: 'decline', threshold: 3, windowDays: 180, severity: 'warning' },
  { key: 'weight_loss', label: 'Weight loss ≥ 10%', metric: 'weight', operator: 'decline_pct', threshold: 10, windowDays: 90, severity: 'warning' },
];

export function evaluateAlertRules(metrics = {}, rules = DEFAULT_ALERT_RULES, now = new Date()) {
  const out = [];
  const nowMs = now instanceof Date ? now.getTime() : Date.parse(now);
  for (const rule of rules) {
    if (rule.active === false) continue;
    const series = (Array.isArray(metrics[rule.metric]) ? metrics[rule.metric] : [])
      .map(p => ({
        date: p.date ? String(p.date) : null,
        value: num(p.value ?? p.score),
        t: p.date ? Date.parse(p.date) : nowMs,
      }))
      .filter(p => p.value !== null)
      .sort((a, b) => a.t - b.t);
    if (series.length === 0) continue;

    const windowMs = (num(rule.windowDays) ?? 7) * 24 * 3600 * 1000;
    const inWindow = series.filter(p => nowMs - p.t <= windowMs);
    if (inWindow.length === 0) continue;

    const latest = series[series.length - 1];
    const firstInWindow = inWindow[0];
    const thr = num(rule.threshold);

    const fire = (value, message) => out.push({
      ruleKey: rule.key, label: rule.label, severity: rule.severity || 'warning',
      metric: rule.metric, value, message,
      observedAt: latest.date, windowDays: rule.windowDays,
    });

    switch (rule.operator) {
      case 'lt': if (latest.value < thr) fire(latest.value, `${rule.label}: ${latest.value} (latest, threshold < ${thr}).`); break;
      case 'lte': if (latest.value <= thr) fire(latest.value, `${rule.label}: ${latest.value} (latest, threshold ≤ ${thr}).`); break;
      case 'gt': if (latest.value > thr) fire(latest.value, `${rule.label}: ${latest.value} (latest, threshold > ${thr}).`); break;
      case 'gte': if (latest.value >= thr) fire(latest.value, `${rule.label}: ${latest.value} (latest, threshold ≥ ${thr}).`); break;
      case 'decline': {
        const delta = latest.value - firstInWindow.value;
        if (delta <= -thr) fire(delta, `${rule.label}: fell ${Math.abs(delta)} points over ${rule.windowDays} days (threshold ${thr}).`);
        break;
      }
      case 'decline_pct': {
        if (firstInWindow.value <= 0) break;
        const pct = ((latest.value - firstInWindow.value) / firstInWindow.value) * 100;
        if (pct <= -thr) fire(Math.round(pct * 10) / 10, `${rule.label}: fell ${Math.abs(Math.round(pct * 10) / 10)}% over ${rule.windowDays} days (threshold ${thr}%).`);
        break;
      }
      default: break;
    }
  }
  const rank = { critical: 0, warning: 1, info: 2 };
  return out.sort((a, b) => (rank[a.severity] ?? 3) - (rank[b.severity] ?? 3));
}
