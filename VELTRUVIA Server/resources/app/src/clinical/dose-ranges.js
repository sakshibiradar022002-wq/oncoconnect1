// ═══════════════════════════════════════════════════════════════════════
// Reviewed dose ranges — the review path for the CDS dosage table.
//
// The built-in table in routes/clinical-support.js covers about 30 drugs.
// Anything else returns checked:false ("Not checked"). Extending it is a
// pharmacy task, not a coding task: values must come from a named reviewer
// with a date and a source.
//
// This module loads reviewed entries from a JSON file and merges them over
// the built-in table. Rules, enforced here and locked by tests:
//   • An entry without reviewedBy, reviewedAt (YYYY-MM-DD), source and unit
//     is rejected. It cannot silently become a "checked" drug.
//   • An entry without any numeric limit (commonDoses / maxDaily /
//     maxPerDose / commonAuc) is rejected.
//   • The file is optional. Missing file = zero reviewed drugs, no error.
//   • Path: DOSE_RANGES_REVIEWED_PATH, else data/dose-ranges.reviewed.json
//     next to the database file.
// ═══════════════════════════════════════════════════════════════════════
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function reviewedRangesPath(dbPath, env = process.env) {
  if (env.DOSE_RANGES_REVIEWED_PATH) return env.DOSE_RANGES_REVIEWED_PATH;
  const dir = dbPath ? dirname(dbPath) : join(process.cwd(), 'data');
  return join(dir, 'dose-ranges.reviewed.json');
}

export function validateReviewedEntry(name, entry) {
  const errors = [];
  if (!entry || typeof entry !== 'object') return [`${name}: not an object`];
  for (const field of ['reviewedBy', 'source', 'unit']) {
    if (typeof entry[field] !== 'string' || !entry[field].trim()) errors.push(`${name}: missing ${field}`);
  }
  if (typeof entry.reviewedAt !== 'string' || !DATE_RE.test(entry.reviewedAt)) {
    errors.push(`${name}: reviewedAt must be YYYY-MM-DD`);
  }
  const numeric = ['commonDoses', 'commonAuc'];
  const hasList = numeric.some(k => Array.isArray(entry[k]) && entry[k].length > 0 && entry[k].every(n => Number.isFinite(n) && n > 0));
  const hasLimit = ['maxDaily', 'maxPerDose'].some(k => Number.isFinite(entry[k]) && entry[k] > 0);
  if (!hasList && !hasLimit) errors.push(`${name}: needs commonDoses/commonAuc or maxDaily/maxPerDose`);
  return errors;
}

// Pure: read a JSON file (or object) and return { entries, reviewedDrugs, reviewedAsOf, warnings }.
export function loadReviewedDoseRanges(filePath) {
  const out = { entries: {}, reviewedDrugs: 0, reviewedAsOf: null, warnings: [] };
  if (!filePath || !existsSync(filePath)) return out;
  let parsed;
  try {
    parsed = JSON.parse(readFileSync(filePath, 'utf8'));
  } catch (e) {
    out.warnings.push(`reviewed dose file unreadable: ${e.message}`);
    return out;
  }
  const entries = parsed && typeof parsed === 'object' ? parsed.entries : null;
  if (!entries || typeof entries !== 'object' || Array.isArray(entries)) {
    out.warnings.push('reviewed dose file has no entries object');
    return out;
  }
  for (const [rawName, entry] of Object.entries(entries)) {
    const name = String(rawName).toLowerCase().trim();
    if (!name) continue;
    const errors = validateReviewedEntry(name, entry);
    if (errors.length) {
      out.warnings.push(...errors);
      continue;
    }
    out.entries[name] = { ...entry, reviewed: true };
    if (!out.reviewedAsOf || entry.reviewedAt > out.reviewedAsOf) out.reviewedAsOf = entry.reviewedAt;
  }
  out.reviewedDrugs = Object.keys(out.entries).length;
  return out;
}

// Pure: built-in table + reviewed entries. A reviewed entry replaces the
// built-in entry for the same name so a reviewer can correct a value.
export function mergeDoseRanges(base, reviewed) {
  const merged = { ...base };
  for (const [name, entry] of Object.entries(reviewed?.entries || {})) {
    merged[name] = { ...(base[name] || {}), ...entry, reviewed: true };
  }
  return merged;
}
