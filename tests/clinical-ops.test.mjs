// Clinical ops tests — patient care plan, plain-language lab explanation,
// X12 837P claim export and the DICOM Part-10 reader.
//
// Pure modules only: no DB, no network, no source modification.

import { test } from 'node:test';
import assert from 'node:assert/strict';

const base = new URL('../VELTRUVIA Server/resources/app/src/clinical/', import.meta.url);
const { buildCarePlan, explainLab, explainLabRow } = await import(new URL('careplan.js', base));
const { build837P, validate837P, x12Date } = await import(new URL('x12.js', base));
const { readDicomMetadata, EXPLICIT_LE } = await import(new URL('dicom.js', base));

const NOW = new Date('2026-12-02T09:00:00.000Z');

// ── Care plan ───────────────────────────────────────────────────────────
test('care plan: next chemo cycle comes before a later appointment', () => {
  const plan = buildCarePlan({
    record: {},
    chemoCycles: [{ status: 'active', current_cycle: 3, total_cycles: 6, next_cycle_date: '2026-12-10', protocol_name: 'Stupp' }],
    appointments: [{ date: '2026-12-20', type: 'Follow-up', status: 'Confirmed' }],
    now: NOW,
  });
  assert.equal(plan.items[0].kind, 'chemo');
  assert.equal(plan.items[0].daysAway, 8);
  assert.match(plan.headline, /Chemotherapy cycle 3 of 6/);
});

test('care plan: cancelled appointments are ignored', () => {
  const plan = buildCarePlan({
    record: {},
    appointments: [{ date: '2026-12-05', type: 'Follow-up', status: 'Cancelled' }],
    now: NOW,
  });
  assert.equal(plan.items.length, 0);
  assert.match(plan.headline, /No upcoming appointments/);
});

test('care plan: a paused cycle is not shown as upcoming treatment', () => {
  const plan = buildCarePlan({
    record: {},
    chemoCycles: [{ status: 'paused', current_cycle: 3, total_cycles: 6, next_cycle_date: '2026-12-10' }],
    now: NOW,
  });
  assert.equal(plan.items.filter(i => i.kind === 'chemo').length, 0);
});

test('care plan: past-dated items are not listed as upcoming', () => {
  const plan = buildCarePlan({
    record: {},
    appointments: [{ date: '2026-11-01', type: 'Review', status: 'Confirmed' }],
    now: NOW,
  });
  assert.equal(plan.items.length, 0);
});

test('care plan: a review interval produces the next review date', () => {
  const plan = buildCarePlan({
    record: { lastAssess: '2026-11-20', reviewIntervalDays: 28 },
    now: NOW,
  });
  assert.equal(plan.items[0].kind, 'review');
  assert.equal(plan.items[0].date, '2026-12-18');
});

// ── Plain-language labs ─────────────────────────────────────────────────
test('explainLab: inside range, with direction against the previous value', () => {
  const r = explainLab({ name: 'Haemoglobin', value: 11.2, ref: '12.0-16.0', previous: 12.4, unit: 'g/dL' });
  assert.equal(r.inRange, false);
  assert.equal(r.direction, 'down');
  assert.match(r.text, /outside the reference range/);
  assert.match(r.text, /lower than the previous result/);
});

test('explainLab: no reference range is stated as unknown, never "normal"', () => {
  const r = explainLab({ name: 'ANC', value: 1.4 });
  assert.equal(r.inRange, null);
  assert.match(r.text, /No reference range is recorded/);
  assert.ok(!/normal/i.test(r.text));
});

test('explainLab: a missing numeric value does not produce a fake result', () => {
  const r = explainLab({ name: 'Platelets', value: 'pending', ref: '150-400' });
  assert.equal(r.inRange, null);
  assert.match(r.text, /no numeric value/);
});

test('explainLab: never marks a result urgent on its own', () => {
  const r = explainLab({ name: 'Potassium', value: 9.9, ref: '3.5-5.0' });
  assert.equal(r.urgent, false);
});

test('explainLabRow: uses the previous row for the comparison', () => {
  const r = explainLabRow({ name: 'Creatinine', value: 1.6, ref: '0.6-1.2' }, { value: 1.0 });
  assert.equal(r.direction, 'up');
  assert.match(r.text, /\+60%/);
});

// ── X12 837P ────────────────────────────────────────────────────────────
const CLAIMS = [{
  claimNumber: 'CLM-1', patientLastName: 'Rao', patientFirstName: 'Meera',
  memberId: 'M-1', payerName: 'Acme Health', payerId: 'P-1', totalCharged: 250,
  diagnoses: ['C71.9'],
  lines: [{ cpt: '99213', charge: 150, units: 1 }, { cpt: '36415', charge: 100, units: 1 }],
}];
const ENVELOPE = {
  senderId: 'VELTRUVIA', receiverId: 'CLEARINGHOUSE', billingName: 'VELTRUVIA CLINIC',
  billingNpi: '1234567890', billingTaxId: '998877665', contactPhone: '5550001111',
  claims: CLAIMS, now: NOW,
};

test('837P: builds a claim file that passes its own structural check', () => {
  const built = build837P(ENVELOPE);
  assert.equal(built.ok, true, built.errors.join('; '));
  const check = validate837P(built.text);
  assert.equal(check.ok, true, check.problems.join('; '));
});

test('837P: SE01 matches the real segment count', () => {
  const built = build837P(ENVELOPE);
  const segs = built.text.split('~').filter(Boolean);
  const stIndex = segs.findIndex(s => s.startsWith('ST*'));
  const seIndex = segs.findIndex(s => s.startsWith('SE*'));
  assert.equal(Number(segs[seIndex].split('*')[1]), seIndex - stIndex + 1);
});

test('837P: refuses to build without a billing NPI or tax ID', () => {
  const built = build837P({ ...ENVELOPE, billingNpi: '', billingTaxId: '' });
  assert.equal(built.ok, false);
  assert.equal(built.errors.length, 2);
});

test('837P: a claim without service lines is reported, not silently dropped', () => {
  const built = build837P({ ...ENVELOPE, claims: [{ ...CLAIMS[0], lines: [] }] });
  assert.equal(built.ok, false);
  assert.match(built.errors.join(' '), /no service lines/);
});

test('837P: carries the member id and payer into the claim loop', () => {
  const built = build837P(ENVELOPE);
  assert.match(built.text, /NM1\*IL\*1\*Rao\*Meera\*+MI\*M-1/);
  assert.match(built.text, /NM1\*PR\*2\*Acme Health\*\*\*\*\*PI\*P-1/);
});

test('x12Date: formats as CCYYMMDD', () => {
  assert.equal(x12Date('2026-12-02'), '20261202');
});

// ── DICOM ───────────────────────────────────────────────────────────────
function element(group, elem, vr, value) {
  const g = Buffer.alloc(2); g.writeUInt16LE(group);
  const e = Buffer.alloc(2); e.writeUInt16LE(elem);
  const vrBuf = Buffer.from(vr, 'latin1');
  const valueBuf = Buffer.from(value, 'latin1');
  // DICOM values are even-length; the pad byte counts in the length field.
  const pad = valueBuf.length % 2;
  const len = Buffer.alloc(2); len.writeUInt16LE(valueBuf.length + pad);
  return Buffer.concat([g, e, vrBuf, len, valueBuf, Buffer.alloc(pad)]);
}

function syntheticDicom(overrides = {}) {
  const t = {
    sop: '1.2.3.4.5.1', study: '1.2.3.4.5.100', series: '1.2.3.4.5.200',
    patientId: 'VLT-ABC123', modality: 'MR', ...overrides,
  };
  const preamble = Buffer.alloc(128);
  const magic = Buffer.from('DICM', 'latin1');
  // File meta group: (0002,0000) UL group length, (0002,0010) UI transfer syntax.
  const metaLen = Buffer.alloc(2); metaLen.writeUInt16LE(4);
  const metaUl = Buffer.alloc(4); metaUl.writeUInt32LE(0);
  const meta = Buffer.concat([
    Buffer.from([0x02, 0x00, 0x00, 0x00]), Buffer.from('UL', 'latin1'), metaLen, metaUl,
    element(0x0002, 0x0010, 'UI', EXPLICIT_LE),
  ]);
  const dataset = Buffer.concat([
    element(0x0008, 0x0018, 'UI', t.sop),
    element(0x0008, 0x0060, 'CS', t.modality),
    element(0x0010, 0x0020, 'LO', t.patientId),
    element(0x0020, 0x000D, 'UI', t.study),
    element(0x0020, 0x000E, 'UI', t.series),
  ]);
  return Buffer.concat([preamble, magic, meta, dataset]);
}

test('DICOM: reads the identifiers a scanner sends', () => {
  const r = readDicomMetadata(syntheticDicom());
  assert.equal(r.ok, true, r.error);
  assert.equal(r.transferSyntax, EXPLICIT_LE);
  assert.equal(r.tags.patientId, 'VLT-ABC123');
  assert.equal(r.tags.studyInstanceUid, '1.2.3.4.5.100');
  assert.equal(r.tags.sopInstanceUid, '1.2.3.4.5.1');
  assert.equal(r.tags.modality, 'MR');
});

test('DICOM: rejects a file without the DICM prefix instead of guessing', () => {
  const r = readDicomMetadata(Buffer.alloc(400));
  assert.equal(r.ok, false);
  assert.match(r.error, /DICM/);
});

test('DICOM: rejects a file missing PatientID', () => {
  const r = readDicomMetadata(syntheticDicom({ patientId: '' }));
  assert.equal(r.ok, false);
  assert.match(r.error, /Patient ID|Missing required/);
});

test('DICOM: rejects a truncated file', () => {
  const full = syntheticDicom();
  const r = readDicomMetadata(full.subarray(0, full.length - 5));
  assert.equal(r.ok, false);
});
