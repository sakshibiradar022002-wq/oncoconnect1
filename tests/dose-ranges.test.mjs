// Reviewed dose-range path — locks the rule that a dose value can only be
// added to the CDS table with a named reviewer, a date and a source.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const mod = await import(new URL('../VELTRUVIA Server/resources/app/src/clinical/dose-ranges.js', import.meta.url));
const { loadReviewedDoseRanges, mergeDoseRanges, validateReviewedEntry, reviewedRangesPath } = mod;

const dir = mkdtempSync(join(tmpdir(), 'veltruvia-dose-'));
function fileWith(obj) {
  const p = join(dir, `ranges-${Math.random().toString(36).slice(2)}.json`);
  writeFileSync(p, JSON.stringify(obj));
  return p;
}

test('a reviewed entry needs reviewedBy, a dated reviewedAt, source, unit and a limit', () => {
  const ok = validateReviewedEntry('temozolomide', {
    reviewedBy: 'R. Pharmacist', reviewedAt: '2026-12-17', source: 'SmPC 2026',
    unit: 'mg/m²/day', maxDaily: 200,
  });
  assert.deepEqual(ok, []);
  const bad = validateReviewedEntry('temozolomide', { unit: 'mg', maxDaily: 200 });
  assert.ok(bad.length >= 3, 'unreviewed entry must list every missing review field');
  assert.ok(bad.some(e => /reviewedBy/.test(e)));
  assert.ok(bad.some(e => /reviewedAt/.test(e)));
});

test('an entry with no numeric limit is rejected even when it is reviewed', () => {
  const errs = validateReviewedEntry('drug-x', {
    reviewedBy: 'R. Pharmacist', reviewedAt: '2026-12-17', source: 'label', unit: 'mg',
  });
  assert.ok(errs.some(e => /commonDoses/.test(e)));
});

test('missing file means zero reviewed drugs and no error', () => {
  const r = loadReviewedDoseRanges(join(dir, 'does-not-exist.json'));
  assert.equal(r.reviewedDrugs, 0);
  assert.equal(r.reviewedAsOf, null);
  assert.deepEqual(r.warnings, []);
});

test('unreviewed entries in the file are rejected and reported, never loaded', () => {
  const p = fileWith({ schemaVersion: 1, entries: {
    temozolomide: { unit: 'mg', maxDaily: 999 }, // no reviewer fields
    lomustine: {
      reviewedBy: 'R. Pharmacist', reviewedAt: '2026-12-17', source: 'SmPC 2026',
      unit: 'mg/m²', maxPerDose: 130,
    },
  } });
  const r = loadReviewedDoseRanges(p);
  assert.equal(r.reviewedDrugs, 1);
  assert.ok(r.entries.lomustine, 'valid entry is loaded');
  assert.ok(!r.entries.temozolomide, 'unreviewed entry is not loaded');
  assert.ok(r.warnings.some(w => /temozolomide/.test(w)));
  assert.equal(r.reviewedAsOf, '2026-12-17');
});

test('reviewed entries merge over the built-in table without mutating it', () => {
  const base = { temozolomide: { maxDaily: 200, unit: 'mg/m²/day' }, lomustine: { maxPerDose: 130 } };
  const r = loadReviewedDoseRanges(fileWith({ entries: {
    temozolomide: {
      reviewedBy: 'R. Pharmacist', reviewedAt: '2026-12-17', source: 'SmPC 2026',
      unit: 'mg/m²/day', maxDaily: 250, notes: 'reviewed correction',
    },
    newdrug: {
      reviewedBy: 'R. Pharmacist', reviewedAt: '2026-12-17', source: 'label',
      unit: 'mg', commonDoses: [5, 10],
    },
  } }));
  const merged = mergeDoseRanges(base, r);
  assert.equal(merged.temozolomide.maxDaily, 250);
  assert.equal(merged.temozolomide.reviewed, true);
  assert.ok(merged.newdrug, 'new reviewed drug is added');
  assert.equal(base.temozolomide.maxDaily, 200, 'built-in table is not mutated');
});

test('the shipped reviewed-ranges file is valid and currently has zero entries', async () => {
  const { readFileSync } = await import('node:fs');
  const p = new URL('../contracts/dose-ranges.reviewed.json', import.meta.url);
  const parsed = JSON.parse(readFileSync(p, 'utf8'));
  assert.equal(parsed.schemaVersion, 1);
  assert.equal(typeof parsed.entries, 'object');
  assert.equal(Object.keys(parsed.entries).length, 0, 'no invented doses are shipped');
});

test('path resolves to the database directory unless overridden', () => {
  assert.equal(reviewedRangesPath('/data/veltruvia.db', {}), '/data/dose-ranges.reviewed.json');
  assert.equal(reviewedRangesPath('/data/veltruvia.db', { DOSE_RANGES_REVIEWED_PATH: '/etc/x.json' }), '/etc/x.json');
});

test.after(() => rmSync(dir, { recursive: true, force: true }));
