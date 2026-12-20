// Shared pre-prescribe safety checks used by EVERY prescription path:
// new prescription, edit, refill/re-activate, and the structured e-prescribe
// route. Returns warnings; it never blocks — the prescriber decides.
import { db } from '../db/index.js';

function norm(s) {
  return String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();
}

// Allergy match against the brand name, generic name and composition. Matches
// on whole-word / substring in either direction, like the CDS allergy check.
function allergyMatches(allergyName, terms) {
  const a = norm(allergyName);
  if (!a || a.length < 3) return false;
  return terms.some(t => t && (t.includes(a) || a.includes(t)));
}

// Split a medication label into searchable name terms:
// "Temozolomide 100 mg" → ['temozolomide 100 mg', 'temozolomide']
function medTerms(...fields) {
  const out = [];
  for (const f of fields) {
    const n = norm(f);
    if (!n) continue;
    out.push(n);
    const base = n.replace(/\d+(\.\d+)?\s*(mg|ml|mcg|g|iu|%|mg\/ml|mg\/m2)\b.*$/i, '').trim();
    if (base && base !== n) out.push(base);
  }
  return [...new Set(out)];
}

export async function checkPrescriptionSafety({
  patientMrn, medication, genericName, composition,
  dosage, frequency, route, excludeId,
}) {
  const warnings = [];
  const mrn = String(patientMrn || '').trim().toUpperCase();
  const terms = medTerms(medication, genericName, composition);
  if (!mrn || !terms.length) return warnings;

  // 1. Allergies
  try {
    const allergies = await db.prepare('SELECT * FROM patient_allergies WHERE patient_mrn = ?').all(mrn);
    for (const allergy of allergies || []) {
      if (allergyMatches(allergy.drug_name, terms)) {
        warnings.push({
          type: 'allergy',
          severity: allergy.severity || 'moderate',
          message: `⚠️ PATIENT ALLERGY: ${allergy.drug_name} (reaction: ${allergy.reaction || 'unknown'})`,
        });
      }
    }
  } catch { /* allergy table missing — skip */ }

  // 2. Interactions with other active prescriptions
  try {
    const activeRxs = await db.prepare(
      "SELECT id, medication FROM prescriptions WHERE patient_mrn = ? AND status = 'active'"
    ).all(mrn);
    const others = (activeRxs || []).filter(r => r.id !== excludeId);
    if (others.length) {
      const rules = await db.prepare(
        'SELECT drug_a, drug_b, severity, description, recommendation FROM drug_interactions'
      ).all();
      for (const other of others) {
        const otherTerms = medTerms(other.medication);
        for (const inter of rules || []) {
          const a = norm(inter.drug_a), b = norm(inter.drug_b);
          if (!a || !b) continue;
          const forward = terms.some(t => t.includes(a)) && otherTerms.some(t => t.includes(b));
          const reverse = terms.some(t => t.includes(b)) && otherTerms.some(t => t.includes(a));
          if (forward || reverse) {
            const msg = `⚠️ DRUG INTERACTION (${inter.severity}): ${medication} + ${other.medication} — ${inter.description}`;
            if (!warnings.some(w => w.type === 'interaction' && w.message === msg)) {
              warnings.push({
                type: 'interaction', severity: inter.severity, message: msg,
                recommendation: inter.recommendation,
              });
            }
          }
        }
      }
    }
  } catch { /* interaction table missing — skip */ }

  // 3. Pediatric / renal dosing safety
  try {
    const { checkDosing } = await import('../routes/dosing.js');
    const dosingWarnings = await checkDosing({
      patientMrn: mrn, medication, dosage, frequency, route,
    });
    warnings.push(...(dosingWarnings || []));
  } catch (e) {
    console.warn('[rx] dosing check failed:', e.message);
  }

  return warnings;
}
