# VELTRUVIA — AI-Era Plan (Small Report)

Date: 15 December 2026
System: VELTRUVIA neuro-oncology EMR (Server, Doctor, Patient, Lab)
Owner: clinic operator

## 1. Goal

Make VELTRUVIA work in the AI era by adding its own agents.
Keep patient safety, privacy and legal rules first.
No agent changes data on its own. A person always approves.

## 2. What an agent is here

An agent has five fixed parts:
1. A job — one clear task.
2. A tool list — only the exact functions it can call.
3. A permission level — tied to the logged-in user's role.
4. A boundary — one patient, one clinic, one provider.
5. A stop rule — it asks a person before any write, order, dose,
   diagnosis, invoice or outside message.

## 3. Where it lives

One Agent Gateway inside the Server. All apps call it.
No app calls an AI provider directly.
Parts of the gateway:
- Policy engine (default = deny).
- PHI guard (de-identify or block if no signed BAA).
- Model router (local model for full PHI, BAA-covered cloud for
  de-identified data).
- Tool registry (read / draft / write levels; write returns a draft
  that a human submits).
- Approval step (doctor or staff signs the draft).
- Agent audit (extends the existing chain-hashed audit log).
- Kill switch (one flag per agent, one global flag).
- Prompt files under agents/prompts/ with a version number.

## 4. Agent catalog (importance inside each section = 100%)

### A. Doctor / Clinical workflow
- Pre-Visit Brief 20% (read only)
- Note Scribe 18% (draft only)
- Record Summariser 15% (read only)
- Medication Safety Check 15% (read only)
- Voice Scribe 8% (draft only, on-device)
- Document Q&A 7% (read only)
- Visit Summary Draft 6% (draft only)
- Referral Letter 6% (draft only)
- Patient Message Drafter 5% (draft only)

### B. Lab and diagnostics
- Lab Intake (HL7 check) 25% (read only)
- Result Cross-Check 25% (read only)
- Lab Report Reader 25% (draft only)
- Report Formatter 15% (draft only)
- Sample Tracking 10% (read only)

### C. Imaging
- Imaging Report Indexer 65% (read only)
- Scan QA 35% (read only)
- Image-reading AI (tumour detection): DO NOT BUILD YET (medical device scope)

### D. Billing and admin
- Billing Checker 25% (draft only)
- Coding Check 25% (draft only)
- Denial / Appeal Drafter 15% (draft only)
- Invoice Auditor 15% (draft only)
- No-Show Agent 10% (draft only)
- Schedule Agent 10% (draft only)

### E. Patient side
- Care Plan Explainer 40% (draft only)
- Appointment & Report Reader 35% (draft only)
- Symptom Triage Helper 25% (no diagnosis; keep rule-based)

### F. Security, compliance and operations
- Compliance Sentinel 30% (read only)
- Backup & Health Agent 20% (read only)
- Anomaly Agent 15% (read only)
- Consent & Disclosure Agent 15% (draft only)
- Policy Q&A Agent 10% (read only)
- Onboarding Agent 10% (read only)

### G. Data and release engineering
- De-identification Agent 45% (draft only)
- Test Case Agent 30% (draft only)
- Release Notes Agent 25% (read only)

Overall top 10:
1. Compliance Sentinel
2. Pre-Visit Brief
3. Lab Intake check
4. Result Cross-Check
5. Lab Report Reader
6. Medication Safety Check
7. Note Scribe
8. Record Summariser
9. Backup & Health Agent
10. Care Plan Explainer

## 5. Compliance position

HIPAA:
- Signed BAA needed from any model provider. Free consumer tiers are banned.
- Minimum necessary data only. No training on patient data.
- Encrypted in transit and at rest. Audit every agent action.
- Fail closed on PHI. Kill switch per agent.
- Close open items first: Cloudflare BAA, Sentry (off or covered), Gmail
  app-password path stays off, S8 counsel decision.

FDA:
- Stay inside Clinical Decision Support exemption.
- No image reading, no auto-diagnosis, no dose or treatment advice.
- Show the basis (sources) for every suggestion.
- Label outputs: "Draft — AI-generated. Not a diagnosis. Clinician
  review required."
- Keep a written intended-use statement per agent.
- Do not make disease claims in marketing.

India DPDP:
- Stricter breach clock may bind first. Plan notice timing accordingly.
- Patients can ask for no AI involvement.

## 6. Cost

- Option 1, local model: one-time hardware $1,500–$3,000 (about
  ₹1.3–2.5 lakh), no per-request fee, no data leaves the clinic.
- Option 2, cloud with BAA: roughly a few cents per summary; a busy
  clinic $20–$150 per month, plus a paid business/enterprise plan.
- Option 3, rules and scripts: $0 extra. Start here for simple agents.
- Other costs: developer time, legal review, penetration test, compliance
  items already open.

## 7. Build order

1. Document and gates: AGENT-POLICY.md, intended-use per agent, update
   privacy notice and risk register.
2. Agent Gateway skeleton: policy, PHI guard, audit, kill switch, local
   model adapter. Test with fake data only.
3. Record Summariser (read only, with citations).
4. Lab Report Reader (value-by-value confirmation).
5. Document Q&A (from your own docs only).
6. Billing Checker and Patient Message Drafter.
7. Compliance Sentinel and Backup & Health Agent.
8. Evaluate higher-risk agents only after legal review.

Each step ships behind an off-by-default flag. Run on synthetic or
de-identified records first. Widen only after the compliance chain closes.

## 8. Files to add (not yet created)

- AGENT-POLICY.md
- docs/agents/<name>.md (one page per agent)
- agents/ folder in the Server bundle
- Extend RISK-REGISTER.md and INCIDENT-RESPONSE.md

No code is changed by this report. Build only when you ask.
"