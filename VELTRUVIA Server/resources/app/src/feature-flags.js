// Feature switches — one small JSON file on the server.
//
// Each optional feature has a switch so staff can turn it off without a new
// build. Turning a switch off hides the feature in the app; the rest of the
// app stays the same. The file holds no patient data.
//
// The file lives next to the database:
//   <dirname(DB_PATH)>/feature-flags.json
// Override with FEATURE_FLAGS_PATH. A missing file means "use the defaults".

import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

function flagsPath() {
  if (process.env.FEATURE_FLAGS_PATH) return process.env.FEATURE_FLAGS_PATH;
  return join(dirname(process.env.DB_PATH || './chemocure.db'), 'feature-flags.json');
}

// Known switches. Add a new feature here with its own default.
// Defaults are chosen so nothing new turns on without a decision.
export const FEATURE_FLAGS = [
  {
    name: 'patientSummary',
    label: 'Patient summary (local)',
    description: 'Shows the Summary button on appointment cards and the record Appointments tab. It reads only the saved record and uses no outside service.',
    default: true,
  },
  {
    name: 'labTrend',
    label: 'Lab trend explainer (local)',
    description: 'Shows a Lab trend button in the record Labs tab. It compares saved lab results and explains the change in simple words. No outside service. Off by default.',
    default: false,
  },
  {
    name: 'symptomAlert',
    label: 'Symptom-log alert (local)',
    description: 'Shows a Check symptom logs button in Health Calendar. It flags recent logs with high pain, seizure, fever, or low cognition. No outside service. Off by default.',
    default: false,
  },
];

const KNOWN = Object.fromEntries(FEATURE_FLAGS.map(f => [f.name, f.default]));
const isKnown = (name) => typeof name === 'string' && Object.hasOwn(KNOWN, name);

function readFileFlags() {
  try {
    const path = flagsPath();
    if (!existsSync(path)) return {};
    const data = JSON.parse(readFileSync(path, 'utf-8'));
    if (!data || typeof data !== 'object' || Array.isArray(data)) return {};
    const out = {};
    for (const [k, v] of Object.entries(data)) {
      if (isKnown(k) && typeof v === 'boolean') out[k] = v;
    }
    return out;
  } catch (e) {
    console.error('[feature-flags] cannot read file — using defaults:', e.message);
    return {};
  }
}

// Current value of every known switch.
export function readFeatureFlags() {
  return { ...KNOWN, ...readFileFlags() };
}

// Change one switch. Returns null when the name is unknown.
export function setFeatureFlag(name, enabled) {
  if (!isKnown(name)) return null;
  const next = { ...readFeatureFlags(), [name]: !!enabled };
  const path = flagsPath();
  mkdirSync(dirname(path), { recursive: true });
  const tmp = path + '.' + process.pid + '.tmp';
  writeFileSync(tmp, JSON.stringify(next, null, 2), { mode: 0o600 });
  renameSync(tmp, path);
  return next;
}

// The list for the admin screen.
export function describeFeatureFlags() {
  const current = readFeatureFlags();
  return FEATURE_FLAGS.map(f => ({ ...f, enabled: current[f.name] }));
}
