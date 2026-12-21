#!/usr/bin/env node
// Export the two clinical-content gap lists as CSV files, ready to send
// to a clinician or pharmacist.
//
//   node scripts/export-clinical-gaps.mjs
//
// Writes:
//   contracts/supportive-care-blank.csv   — drugs with no monitoring and no
//                                           contraindication text (the 31).
//   contracts/dose-ranges-pharmacist.csv  — every drug in the database, with
//                                           the current range status and blank
//                                           columns for the pharmacist.
//
// The second file is read back by scripts/import-reviewed-dose-ranges.mjs.

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const CANON = join(ROOT, 'VELTRUVIA Server', 'resources', 'app');

const { DRUG_DATABASE } = await import(
  new URL('../VELTRUVIA Server/resources/app/src/db/drug-database.js', import.meta.url)
);

// Built-in dosage validation table lives inside routes/clinical-support.js.
// Read its keys with a simple text scan so this script does not boot the server.
function builtInRangeKeys() {
  const src = readFileSync(join(CANON, 'src', 'routes', 'clinical-support.js'), 'utf8');
  const start = src.indexOf('const dosageRanges = {');
  if (start === -1) return new Set();
  const end = src.indexOf('\n};', start);
  const block = src.slice(start, end === -1 ? undefined : end);
  const keys = new Set();
  for (const m of block.matchAll(/^ {2}'([^']+)':\s*\{/gm)) keys.add(m[1]);
  return keys;
}

function csvCell(v) {
  const s = v === undefined || v === null ? '' : String(v);
  if (/[",\n\r]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
  return s;
}
function csvRow(cells) {
  return cells.map(csvCell).join(',');
}

function dosingText(d) {
  if (!d) return '';
  const parts = [];
  if (d.standard) parts.push(d.standard);
  if (d.unit) parts.push(`[${d.unit}]`);
  if (d.frequency) parts.push(d.frequency);
  if (d.maxDaily) parts.push(`maxDaily=${d.maxDaily}`);
  if (d.maxPerDose) parts.push(`maxPerDose=${d.maxPerDose}`);
  return parts.join(' ');
}

const keys = Object.keys(DRUG_DATABASE);
const checked = builtInRangeKeys();

// ── 1. Supportive-care entries with no monitoring or contraindication text ──
const bare = keys.filter(k => {
  const d = DRUG_DATABASE[k];
  const noMon = !(d.monitoring && d.monitoring.length);
  const noContra = !(d.contraindications && d.contraindications.length);
  return noMon && noContra;
});

const careHeader = [
  'drug_key', 'generic', 'brand', 'drug_class', 'route', 'dosing_now',
  'monitoring_TEXT_TO_FILL', 'contraindications_TEXT_TO_FILL',
  'author', 'date_YYYY-MM-DD', 'source_guideline_and_date',
];
const careRows = [csvRow(careHeader)];
for (const k of bare) {
  const d = DRUG_DATABASE[k];
  careRows.push(csvRow([
    k, d.generic || k, d.brand || '', d.class || '', d.route || '',
    dosingText(d.dosing), '', '', '', '', '',
  ]));
}

// ── 2. Dose-range worksheet for the pharmacist ─────────────────────────────
const doseHeader = [
  'drug_key', 'generic', 'brand', 'drug_class', 'route',
  'already_checked', 'current_range_note',
  'FILL_commonDoses', 'FILL_commonAuc', 'FILL_maxDaily', 'FILL_maxPerDose',
  'FILL_unit', 'FILL_frequency', 'FILL_renalAdjust_yes_no',
  'FILL_source', 'FILL_reviewedBy', 'FILL_reviewedAt_YYYY-MM-DD', 'FILL_notes',
];
const doseRows = [csvRow(doseHeader)];
for (const k of keys) {
  const d = DRUG_DATABASE[k];
  const isChecked = checked.has(k) ? 'yes' : 'no';
  const note = dosingText(d.dosing);
  doseRows.push(csvRow([
    k, d.generic || k, d.brand || '', d.class || '', d.route || '',
    isChecked, note,
    '', '', '', '', '', '', '', '', '', '', '',
  ]));
}

const outDir = join(ROOT, 'contracts');
mkdirSync(outDir, { recursive: true });
const carePath = join(outDir, 'supportive-care-blank.csv');
const dosePath = join(outDir, 'dose-ranges-pharmacist.csv');
writeFileSync(carePath, careRows.join('\n') + '\n');
writeFileSync(dosePath, doseRows.join('\n') + '\n');

const unchecked = keys.filter(k => !checked.has(k)).length;
console.log(`supportive-care blank entries: ${bare.length} of ${keys.length}`);
console.log(`  wrote ${carePath}`);
console.log(`dose range table: ${checked.size} built-in checked, ${unchecked} not checked`);
console.log(`  wrote ${dosePath}`);
console.log('');
console.log('Next: send the CSV to the clinician/pharmacist. For dose ranges, fill');
console.log('the FILL_* columns and run: node scripts/import-reviewed-dose-ranges.mjs');
