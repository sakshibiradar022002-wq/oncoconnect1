// ═══════════════════════════════════════════════════════════════════════
// PATIENT CARE PLAN + PLAIN-LANGUAGE RESULTS — pure, no DB, no PHI.
// ═══════════════════════════════════════════════════════════════════════
// The patient app could show raw numbers and dates but never answered the
// two questions patients actually ask: "what happens next, and when?" and
// "is this result bad?". Both are derivable from data already stored.
//
// Rules:
//   • Never invent a date or a diagnosis. Missing data is an empty item.
//   • Never say "normal" when the reference range is unknown — say so.
//   • Never alarm: a result is described, not diagnosed; the care team
//     remains the authority.

function toDate(v) {
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}
const dayKey = d => d.toISOString().slice(0, 10);
const num = v => {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  // "12.4 g/dL" is a number; "pending" must stay null, not become 0.
  const cleaned = String(v).replace(/[^0-9.\-]/g, '');
  if (!cleaned || cleaned === '-' || cleaned === '.' || cleaned === '-.') return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
};

// ── Care plan ───────────────────────────────────────────────────────
// Inputs are the shapes the app already holds: the record, chemo cycles
// from /api/features/chemo/:mrn, and appointments from the sync store.
export function buildCarePlan({ record = {}, chemoCycles = [], appointments = [], now = new Date() } = {}) {
  const today = toDate(now) || new Date();
  const items = [];

  const push = (kind, title, date, detail, colour) => {
    const d = toDate(date);
    if (!d) return;
    const days = Math.round((d.getTime() - new Date(dayKey(today)).getTime()) / 86400000);
    items.push({ kind, title, date: dayKey(d), daysAway: days, detail: detail || '', colour: colour || 'blue' });
  };

  // 1. Next chemotherapy cycle — the nearest future next_cycle_date.
  const cycles = (Array.isArray(chemoCycles) ? chemoCycles : [])
    .filter(c => c && c.status === 'active')
    .map(c => ({ ...c, when: toDate(c.next_cycle_date) }))
    .filter(c => c.when)
    .sort((a, b) => a.when - b.when);
  if (cycles[0]) {
    push('chemo', `Chemotherapy cycle ${cycles[0].current_cycle} of ${cycles[0].total_cycles}`,
      cycles[0].next_cycle_date, cycles[0].protocol_name || '', 'orange');
  }

  // 2. Next appointment the patient has not cancelled.
  const appts = (Array.isArray(appointments) ? appointments : [])
    .filter(a => a && a.date && !/cancel|declin/i.test(String(a.status || '')))
    .map(a => ({ ...a, when: toDate(a.date) }))
    .filter(a => a.when && a.when >= new Date(dayKey(today)))
    .sort((a, b) => a.when - b.when);
  if (appts[0]) {
    push('appointment', appts[0].type || 'Appointment', appts[0].date,
      [appts[0].time, appts[0].notes].filter(Boolean).join(' · '), 'blue');
  }

  // 3. Next imaging — from the record's imaging reports and last assessment.
  const imaging = (Array.isArray(record.imaging) ? record.imaging : [])
    .map(i => toDate(i.nextDate || i.next))
    .filter(Boolean)
    .sort((a, b) => a - b);
  if (imaging[0] && imaging[0] >= new Date(dayKey(today))) {
    push('imaging', 'Next scan', dayKey(imaging[0]), 'Imaging follow-up', 'cyan');
  }

  // 4. Next review — derived from the last assessment date and cycle length,
  //    only when the record actually carries a cadence.
  const lastAssess = toDate(record.lastAssess);
  const cadenceDays = num(record.reviewIntervalDays);
  if (lastAssess && cadenceDays > 0) {
    const next = new Date(lastAssess.getTime() + cadenceDays * 86400000);
    if (next >= new Date(dayKey(today))) push('review', 'Clinical review', dayKey(next), 'Scheduled follow-up interval', 'green');
  }

  items.sort((a, b) => a.daysAway - b.daysAway);
  return {
    generatedAt: new Date().toISOString(),
    items,
    headline: items.length
      ? (items[0].daysAway <= 0 ? `Today: ${items[0].title}` : `Next: ${items[0].title} in ${items[0].daysAway} day${items[0].daysAway === 1 ? '' : 's'}`)
      : 'No upcoming appointments are recorded yet. Your care team will add them.',
  };
}

// ── Plain-language lab explanation ──────────────────────────────────
// Uses only what the app has: the value, the reference range text and the
// previous value. It states direction and whether it sits inside the range;
// it never assigns a diagnosis.
export function explainLab({ name, value, ref, previous, unit } = {}) {
  const v = num(value);
  const label = String(name || 'Result').trim();
  const suffix = unit ? ` ${unit}` : '';
  if (v === null) {
    return { text: `${label}: no numeric value recorded.`, direction: 'unknown', inRange: null, urgent: false };
  }

  // Reference range: "3.5-10.0", "3.5 – 10", "< 5", "> 40".
  let low = null, high = null;
  const r = String(ref || '').replace(/,/g, '.');
  const range = r.match(/(-?\d+(?:\.\d+)?)\s*(?:-|–|to)\s*(-?\d+(?:\.\d+)?)/i);
  if (range) { low = Number(range[1]); high = Number(range[2]); }
  else {
    const lt = r.match(/^\s*<\s*(-?\d+(?:\.\d+)?)/);
    const gt = r.match(/^\s*>\s*(-?\d+(?:\.\d+)?)/);
    if (lt) high = Number(lt[1]);
    if (gt) low = Number(gt[1]);
  }

  const inRange = low !== null && high !== null ? (v >= low && v <= high) : null;
  const prev = num(previous);
  const change = prev !== null && prev !== 0 ? ((v - prev) / Math.abs(prev)) * 100 : null;

  let direction = 'stable';
  if (change !== null) direction = Math.abs(change) < 5 ? 'stable' : change > 0 ? 'up' : 'down';

  const parts = [`${label} is ${v}${suffix}.`];
  if (inRange === true) parts.push(`That is inside the reference range (${ref}).`);
  else if (inRange === false) parts.push(`That is outside the reference range (${ref}).`);
  else parts.push('No reference range is recorded, so this cannot be called high or low here.');

  if (change !== null) {
    const word = direction === 'stable' ? 'about the same as' : direction === 'up' ? 'higher than' : 'lower than';
    parts.push(`It is ${word} the previous result of ${prev}${suffix} (${change > 0 ? '+' : ''}${Math.round(change)}%).`);
  }
  parts.push('Your care team reviews every result; contact them if you feel unwell before your next visit.');

  return {
    text: parts.join(' '),
    direction,
    inRange,
    changePct: change === null ? null : Math.round(change * 10) / 10,
    // "Urgent" is reserved for a value the clinic's own record already marked
    // critical — this function never invents a threshold.
    urgent: false,
  };
}

// Map a stored lab row (the record's `labs` array) to explainLab inputs.
export function explainLabRow(row = {}, previousRow = null) {
  return explainLab({
    name: row.name,
    value: row.value,
    ref: row.ref,
    unit: row.unit,
    previous: previousRow ? previousRow.value : undefined,
  });
}
