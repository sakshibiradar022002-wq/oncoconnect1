#!/usr/bin/env node
// Turn the pharmacist's filled CSV into the reviewed dose-range file the
// server loads.
//
//   node scripts/import-reviewed-dose-ranges.mjs
//   node scripts/import-reviewed-dose-ranges.mjs --in contracts/dose-ranges-pharmacist.csv --out data/dose-ranges.reviewed.json
//
// The output is validated with the same rules the server uses
// (src/clinical/dose-ranges.js): reviewedBy, reviewedAt, source and unit are
// required, plus at least one of commonDoses, commonAuc, maxDaily, maxPerDose.
// Any bad row stops the import; nothing is written.

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const { validateReviewedEntry } = await import(
  new URL('../VELTRUVIA Server/resources/app/src/clinical/dose-ranges.js', import.meta.url)
);

const args = process.argv.slice(2);
function arg(name, fallback) {
  const i = args.indexOf(name);
  return i !== -1 && args[i + 1] ? args[i + 1] : fallback;
}
const inPath = resolve(ROOT, arg('--in', 'contracts/dose-ranges-pharmacist.csv'));
const outPath = resolve(ROOT, arg('--out', 'data/dose-ranges.reviewed.json'));

// Minimal CSV parser: handles quoted cells with commas, quotes and newlines.
function parseCsv(text) {
  const rows = [];
  let row = [];
  let cur = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') { cur += '"'; i++; } else { quoted = false; }
      } else cur += ch;
      continue;
    }
    if (ch === '"') { quoted = true; continue; }
    if (ch === ',') { row.push(cur); cur = ''; continue; }
    if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cur); cur = '';
      if (row.some(c => c.trim() !== '')) rows.push(row);
      row = [];
      continue;
    }
    cur += ch;
  }
  row.push(cur);
  if (row.some(c => c.trim() !== '')) rows.push(row);
  return rows;
}

const rows = parseCsv(readFileSync(inPath, 'utf8'));
if (!rows.length) {
  console.error(`Empty file: ${inPath}`);
  process.exit(1);
}
const header = rows[0].map(h => h.trim());
const col = Object.fromEntries(header.map((h, i) => [h, i]));
const need = ['drug_key', 'FILL_unit', 'FILL_source', 'FILL_reviewedBy', 'FILL_reviewedAt_YYYY-MM-DD'];
for (const n of need) {
  if (!(n in col)) {
    console.error(`Missing column in CSV header: ${n}`);
    process.exit(1);
  }
}

function cell(row, name) {
  const i = col[name];
  return i === undefined || row[i] === undefined ? '' : String(row[i]).trim();
}
function numbers(s) {
  return s.split(/[;,|\s]+/).map(x => Number(x)).filter(n => Number.isFinite(n) && n > 0);
}

const entries = {};
const errors = [];
let filled = 0;
let skipped = 0;
let latest = null;

for (let r = 1; r < rows.length; r++) {
  const row = rows[r];
  const name = cell(row, 'drug_key').toLowerCase();
  if (!name) continue;
  const filledCells = header
    .filter(h => h.startsWith('FILL_'))
    .map(h => cell(row, h))
    .filter(Boolean);
  if (!filledCells.length) { skipped++; continue; }

  const entry = {
    unit: cell(row, 'FILL_unit'),
    source: cell(row, 'FILL_source'),
    reviewedBy: cell(row, 'FILL_reviewedBy'),
    reviewedAt: cell(row, 'FILL_reviewedAt_YYYY-MM-DD'),
  };
  const commonDoses = numbers(cell(row, 'FILL_commonDoses'));
  if (commonDoses.length) entry.commonDoses = commonDoses;
  const commonAuc = numbers(cell(row, 'FILL_commonAuc'));
  if (commonAuc.length) entry.commonAuc = commonAuc;
  const maxDaily = Number(cell(row, 'FILL_maxDaily'));
  if (Number.isFinite(maxDaily) && maxDaily > 0) entry.maxDaily = maxDaily;
  const maxPerDose = Number(cell(row, 'FILL_maxPerDose'));
  if (Number.isFinite(maxPerDose) && maxPerDose > 0) entry.maxPerDose = maxPerDose;
  const frequency = cell(row, 'FILL_frequency');
  if (frequency) entry.frequency = frequency;
  const renal = cell(row, 'FILL_renalAdjust_yes_no').toLowerCase();
  if (renal === 'yes' || renal === 'no') entry.renalAdjust = renal === 'yes';
  const notes = cell(row, 'FILL_notes');
  if (notes) entry.notes = notes;

  const rowErrors = validateReviewedEntry(name, entry);
  if (rowErrors.length) { errors.push(...rowErrors); continue; }
  entries[name] = entry;
  filled++;
  if (!latest || entry.reviewedAt > latest) latest = entry.reviewedAt;
}

if (errors.length) {
  console.error('Import stopped. Fix these rows and run again:');
  for (const e of errors) console.error('  - ' + e);
  process.exit(1);
}
if (!filled) {
  console.error('No row has any FILL_* value yet. Nothing written.');
  process.exit(1);
}

const out = {
  schemaVersion: 1,
  status: 'pharmacist-reviewed',
  reviewedAsOf: latest,
  entries,
};
mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, JSON.stringify(out, null, 2) + '\n');
console.log(`Imported ${filled} reviewed drug(s); ${skipped} row(s) left blank.`);
console.log(`Wrote ${outPath}`);
console.log('Restart the server and check POST /api/clinical/dosage-check.');
