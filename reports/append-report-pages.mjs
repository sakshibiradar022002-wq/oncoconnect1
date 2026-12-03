// Append pages 52+ to VELTRUVIA-Build-Report-v2.7.1.pdf without touching
// pages 1–51. Run: node reports/append-report-pages.mjs
import { PDFDocument, rgb } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import { readFileSync, writeFileSync } from 'node:fs';

const SRC = 'VELTRUVIA-Build-Report-v2.7.1.pdf';
const OUT = 'VELTRUVIA-Build-Report-v2.7.14.pdf';
const EDITION = 'v2.7.14';

const pdf = await PDFDocument.load(readFileSync(SRC));
pdf.registerFontkit(fontkit);
const regular = await pdf.embedFont(readFileSync('report/fonts/DejaVuSans.ttf'), { subset: true });
const bold = await pdf.embedFont(readFileSync('report/fonts/DejaVuSans-Bold.ttf'), { subset: true });
const mono = await pdf.embedFont(readFileSync('report/fonts/DejaVuSansMono.ttf'), { subset: true });

const W = 595.28, H = 841.89, M = 56, CW = W - M * 2;
const ink = rgb(0.11, 0.13, 0.17);
const dim = rgb(0.42, 0.46, 0.52);
const accent = rgb(0.10, 0.34, 0.86);
const rule = rgb(0.85, 0.87, 0.91);

let page = null;
let y = 0;
let pageNo = pdf.getPageCount();

function newPage() {
  page = pdf.addPage([W, H]);
  pageNo += 1;
  y = H - M;
  page.drawText('VELTRUVIA — from HealthIO to ' + EDITION, { x: M, y: H - 34, size: 7.5, font: regular, color: dim });
  page.drawLine({ start: { x: M, y: H - 40 }, end: { x: W - M, y: H - 40 }, thickness: 0.5, color: rule });
}
// Footers are drawn in one pass after the last page is built, so the total is
// known and nothing is ever painted over (painted-over text stays in the
// content stream and shows up in extraction and search).
function footer() {}

function wrap(text, font, size, width) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let cur = '';
  for (const w of words) {
    const t = cur ? cur + ' ' + w : w;
    if (font.widthOfTextAtSize(t, size) <= width) cur = t;
    else { if (cur) lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  return lines;
}

function ensure(h) { if (y - h < M + 10) { footer(); newPage(); } }

function h1(text) {
  ensure(70);
  y -= 26;
  page.drawText(text, { x: M, y, size: 19, font: bold, color: accent });
  y -= 12;
  page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 1.2, color: accent });
  y -= 22;
}
function h2(text) {
  ensure(50);
  y -= 18;
  page.drawText(text, { x: M, y, size: 12.5, font: bold, color: ink });
  y -= 18;
}
function p(text, opts = {}) {
  const size = opts.size || 9.4;
  const font = opts.mono ? mono : (opts.bold ? bold : regular);
  const lines = wrap(text, font, size, CW);
  for (const line of lines) {
    ensure(size + 6);
    page.drawText(line, { x: M, y, size, font, color: opts.color || ink });
    y -= size + 4.2;
  }
  y -= 4;
}
function bullet(text, size = 9.4) {
  const lines = wrap(text, regular, size, CW - 14);
  lines.forEach((line, i) => {
    ensure(14);
    if (i === 0) page.drawText('•', { x: M + 2, y, size, font: regular, color: accent });
    page.drawText(line, { x: M + 14, y, size, font: regular, color: ink });
    y -= 13;
  });
  y -= 2;
}
function table(rows, widths, size = 8.6) {
  const prepped = rows.map(row => row.map((c, i) => wrap(String(c), regular, size, widths[i])));
  const heights = prepped.map(cells => Math.max(...cells.map(c => c.length)) * (size + 3) + 6);
  const total = heights.reduce((a, b) => a + b, 0);
  // Keep a whole table on one page when it can fit on one page.
  if (total < H - 2 * M - 40 && y - total < M + 14) { footer(); newPage(); }
  for (let r = 0; r < rows.length; r++) {
    const cells = prepped[r];
    const height = heights[r];
    ensure(height);
    let x = M;
    cells.forEach((lines, i) => {
      lines.forEach((line, li) => {
        page.drawText(line, { x, y: y - 10 - li * (size + 3), size, font: regular, color: ink });
      });
      x += widths[i];
    });
    y -= height;
    page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.4, color: rule });
  }
  y -= 8;
}
function gap(n = 8) { y -= n; }

// ─────────────────────────────────────────────────────────────────────

newPage();
h1('Part 9 — Closing the gaps the review named');
p('This part was written after the 2.7.1 report, and it exists because a list of "what is still open" is only useful if it gets shorter. Pages 1–51 stand exactly as published; nothing in them has been rewritten. What follows is the work that came after: ten gaps named in §8.4 and in the follow-up review, each one either closed in code or, where a vendor is genuinely required, narrowed to the honest boundary.');
gap(4);
p('The rule from page 4 still applies: where something was not tested it says so, and where a feature stops short of what the name implies, that boundary is stated before the benefit.');

h2('The numbers in this checkout, measured');
table([
  ['Measure', 'Value', 'How it was measured'],
  ['Route files', '28 (was 24)', 'ls src/routes/*.js'],
  ['Route registrations', '451', 'grep -o "\\.get(|\\.post(..." across src/routes'],
  ['Server source', '18,484 lines', "find src -name '*.js' | xargs cat | wc -l"],
  ['Commits', '271', 'git rev-list --count HEAD'],
  ['Test files', '21 (was 18)', 'ls tests/*.test.mjs'],
  ['Tests passing', '188 / 188', 'npm test'],
  ['Feature checks', '360, four apps', 'scripts/verify-app.mjs'],
  ['Migrations', '3', 'db/migrations/*.sql, PRAGMA user_version'],
], [120, 150, 210]);

p('The route-registration number moved from 211 to 451 partly because there is more code and partly because the older figure came from a narrower pattern. Both are true; the wider pattern counts every chained registration, including the ones added by this part.');


// ─────────────────────────────────────────────────────────────────────
h1('9.1 Scoring the data that was already there');
p('The record captured RECIST sums, TNM categories, MMSE scores and a full WHO CNS 2021 molecular panel, and computed nothing from any of it. A clinician picked "PR – Partial Response" from a dropdown and no part of the system could disagree with them.');
p('Four pure functions now do the arithmetic, in src/clinical/scoring.js, exposed at /api/clinical/score/* and rendered live in the record:');
bullet('RECIST 1.1 from the sum of diameters, including the two rules that are usually implemented wrong — progressive disease needs ≥20% growth from the nadir AND ≥5 mm absolute growth, so a 10 mm → 12.5 mm rise stays stable disease.');
bullet('WHO CNS 2021 integrated diagnosis from the existing panel: H3 K27M → diffuse midline glioma grade 4; IDH-mutant + 1p/19q co-deleted → oligodendroglioma; IDH-mutant with intact 1p/19q → astrocytoma, upgraded to grade 4 by CDKN2A/B homozygous deletion; IDH-wildtype + TERT or EGFR → glioblastoma grade 4.');
bullet('MMSE trend with a ≥3-point meaningful-change threshold and an annualised slope.');
bullet('TNM grouping that refuses to stage CNS tumours at all, and says why. Printing "Stage IIA" over a glioblastoma would have been worse than the empty box it replaced.');
p('Every result carries the arithmetic in a reason string and a confidence, and the record warns when the dropdown disagrees with the measurements rather than silently overwriting either one.');

h2('9.2 A second clinician, for the things that need one');
p('The old code said it plainly: "Check for co-signature (in production, would require second provider)". It was a warning string. There was no queue, no signature record, and chemotherapy could be started and advanced by whoever was logged in.');
bullet('A co_signatures table and a queue: request, sign, decline. The requester cannot sign their own request — the server refuses it with 409, and a test proves it.');
bullet('Advancing a chemotherapy cycle now requires a signed co-signature. A single-prescriber clinic can still proceed, but only by recording a reason, which is written to the clinical audit trail as chemo.cycle_override.');
bullet('The refusal does not mutate anything: the test asserts the cycle is still 1 after a blocked advance.');

h2('9.3 Alerts on trends, not just values');
p('There were trend endpoints for vitals and labs and no rule anywhere that fired on them. Eight rules now live in an alert_rules table (so a clinic can tune thresholds without a release): ANC < 1.0, platelets < 50, haemoglobin < 8, fever ≥ 38.3, SpO₂ < 92, a new seizure, an MMSE fall of ≥3, and ≥10% weight loss.');
p('Alerts dedupe per rule per patient per day — re-saving a record must not page the doctor eight times for one low ANC — and appear in the record with an Acknowledge action. Critical ones push to the doctor.');

// ─────────────────────────────────────────────────────────────────────
h1('9.4 Tumor board with a frozen picture');
p('Free-text MDT notes already existed. What did not exist was any link between a decision and the meeting that made it, or any guarantee that the board saw what the record said at the time. A note edited a week later quietly rewrote history.');
p('Now: a session has a date, a chair and a status; a case attaches one patient to it with a question for the board; adding the case freezes a snapshot of the fields a board actually reads — diagnosis, grade, histology, TNM, RECIST, performance status, MMSE, the core molecular markers, active medications and allergies — and stores it encrypted.');
bullet('The snapshot is evidence, not a copy of the chart. It carries frozenAt and cannot be changed by later edits to the record.');
bullet('A consensus decision is recorded against the case with the clinician who recorded it and a timestamp, and cannot be marked "decided" with no decision text.');
bullet('A session that is closed refuses new cases; the same patient cannot be added twice to one session.');
bullet('GET /api/tb/patients/:mrn returns every board decision for a patient, newest first — the "why" behind a plan, in one call.');
p('Not built: quorum, voting, or attendee sign-off. The decision is recorded by one clinician on behalf of the board, which matches how the free-text note worked before and is what a two-person clinic can actually sustain.');

h2('9.5 Caregiver access that is a token, not an account');
p('In a brain-tumour population the caregiver often is the person holding the phone. There was a "caregiver" contact field and no way to give that person anything.');
p('A caregiver link is created by a clinician, requires recorded consent, and returns an opaque token exactly once; only its SHA-256 hash is stored. The token reads a scoped view: care plan and explained results, and nothing else. Notes, imaging and write access are not in the model at all.');
bullet('Revocation is immediate — a revoked token gets 403 on the next request, which the smoke test exercises end to end.');
bullet('Every read writes an audit row with the caregiver name and the scopes, and increments an access counter the clinician can see.');
bullet('The grant and the revocation themselves are audited, so "who could see this, and when" is answerable.');
p('Not built: a caregiver login, a caregiver app, or patient-initiated grants. Delegation is clinician-initiated because the consent conversation happens in the clinic, and inventing a second identity system would have widened the attack surface faster than it widened access.');

// ─────────────────────────────────────────────────────────────────────
h1('9.6 One timeline per patient');
p('Answering "show me everything that happened to this patient" meant opening five screens. GET /api/care/timeline/:mrn merges clinical_audit_log, co_signatures, alerts, chemo cycles, tumor-board cases and caregiver grants into one ordered list, with a per-source count.');
bullet('Details are decrypted per row with a guard, so one unreadable blob cannot take down the timeline.');
bullet('The record shows it above the health logs, colour-coded by source; the free-text logs stay where they were.');
bullet('It is clinician-only: a caregiver token does not reach it, and the route checks record access before returning anything.');

h2('9.7 Claims that can leave the building');
p('The billing tables captured claims, line items, payers and payments, and there was no way to hand a claim to a payer. The result was a system that could describe revenue but not collect it.');
p('POST /api/interop/claims/837p builds an X12 837P (005010X222A1) from the claim, its invoice line items and the patient record: ISA/GS/ST envelope, submitter and receiver, billing-provider HL, one claim loop per claim with member ID and payer, HI diagnosis codes, and LX/SV1 service lines.');
bullet('SE01 is counted as the file is written, not guessed — the test recomputes it from the segment list and asserts equality.');
bullet('A claim with no service lines is skipped and named in the X-Skipped-Claims header instead of being papered over with an invented CPT code. If no claim is exportable the request returns 400 with the reasons.');
bullet('The record\'s billing tab gets an Export 837P button that downloads the .edi file.');
p('Not built: clearinghouse transmission, 999/277 acknowledgement processing, and ERA posting. Those need a trading-partner agreement; a correct file is the part this system can own.');

h2('9.8 A scanner can now hand us a study');
p('The imaging module could open a .dcm a human had uploaded. Nothing could receive one from the modality or the PACS, which in a real clinic is where images come from.');
p('POST /api/interop/dicom/stow accepts a raw application/dicom body or multipart/related, reads the Part-10 metadata with a small explicit-VR little-endian reader (transfer syntax from the file meta group, then the dataset), and files each instance through the same write path as a hand upload: same store, same encrypted metadata, same MRN index, same SHA-256.');
bullet('The MRN comes from DICOM PatientID (0010,0020), never from the URL, so a scanner cannot file a study against a record it was not given.');
bullet('The reader refuses files without the DICM prefix, files missing the identifiers, and truncated files, instead of guessing.');
bullet('GET /api/interop/dicom/studies/:mrn confirms what arrived without opening the gallery.');
p('Boundary, stated plainly: this is DICOMweb STOW-RS, not DIMSE C-STORE. Modern scanners and PACS speak DICOMweb; a fifteen-year-old modality that only speaks the TCP protocol would need a gateway. Pixel decoding still belongs to the viewer.');

// ─────────────────────────────────────────────────────────────────────
h1('9.9 A first run that tells you what is missing');
p('A new clinic had to know, without being told, that it needed users, patients, protocols, lab ranges and a backup cadence. GET /api/ops/setup/status now answers with seven checks and the evidence for each: accounts, at least one clinician, patient records, protocols, lab ranges, a backup on disk, and a PHI key that is not the default.');
p('Bulk patient import reads a CSV (name, mrn, dob, diag, phone, email, gender), generates an MRN when one is absent, refuses duplicate MRNs, and gives every row its own one-time password — stored only as a PBKDF2 hash in the same format the patient app verifies. The admin page renders a downloadable credentials file with a warning to hand it over securely and delete it.');
p('The importer caps a request at 500 rows and reports skipped rows with the reason rather than failing the batch.');

h2('9.10 Proving a backup without SSH');
p('The restore drill existed as scripts/restore-drill.mjs, which is the right tool for an operator and useless to the person who owns the clinic. POST /api/ops/backups/verify copies the newest backup to a temporary directory, opens the copy read-only with node:sqlite, and checks: integrity_check, table count, user count, a real PHI decryption with the current key, audit rows, and the drift against the live database.');
bullet('It never opens the live file and never modifies the backup — the copy is deleted afterwards either way.');
bullet('A backup encrypted under a lost key fails loudly on the decryption check instead of looking fine.');
bullet('The admin page shows the checks as ticks with their details, and writes backup.verified or backup.verification_failed to the audit log.');

h2('9.11 Offline saves are queued, not lost');
p('The desktop app told the truth when the server was unreachable: "saved on this computer, will sync when connection returns". The sync never happened — the change set was dropped and only the local copy remained. Record saves now enter a local queue, merged rather than replaced so two saves in one outage both land, and are replayed in order on the online event and shortly after load. The toast now says how many changes are pending instead of implying they are gone.');
p('Boundary: the queue covers the record-sync path (pushToServer). It does not queue arbitrary API mutations, because replaying a non-idempotent clinical write twice is worse than asking the clinician to repeat it.');

// ─────────────────────────────────────────────────────────────────────
h1('9.12 The patient finally gets an answer');
p('The patient app could show a lab value and a date. It could not answer the two questions patients actually ask: what happens next, and is this result bad?');
bullet('A care plan assembled from data already stored: the next chemotherapy cycle, the next uncancelled appointment, the next scan, and the next review when the record carries a cadence. Cancelled appointments and paused cycles are excluded, past dates are not shown as upcoming, and an empty plan says so instead of inventing a date.');
bullet('Plain-language results: direction against the previous value, inside or outside the recorded reference range, and an explicit "no reference range is recorded, so this cannot be called high or low here" when the range is unknown. It never says "normal" without a range and never marks anything urgent on its own.');
bullet('The same explanations are available to the clinician at /api/care/results/:mrn, so the doctor and the patient read the same sentence.');
p('The patient accesses their own plan at /api/care/patient-plan, where the MRN comes from the session claims ("ownerId::mrn"), never from the request.');

h2('9.13 SMART on FHIR: configured, or honestly absent');
p('SMART App Launch requires an OAuth2 authorization server. Serving a configuration document with invented endpoints would break every client that trusted it. GET /api/interop/smart-configuration returns a real document only when SMART_AUTH_URL and SMART_TOKEN_URL are set; otherwise it returns 503 with the configuration gap and the capabilities that do exist today (the FHIR CapabilityStatement and patient-scoped reads).');
p('This is the one item on the list that is deliberately not built. It is a dependency, not a sprint.');

h2('What this part did not close');
table([
  ['Still open', 'Why it is still open'],
  ['A real clinic pilot', 'Needs a clinic; no amount of code substitutes'],
  ['BAAs with subprocessors', 'Needs signed agreements, not features'],
  ['S9 Sepolia disclosure', 'Counsel decision; deadline 2027-01-13'],
  ['Third-party penetration test', 'Booked externally, 4–8 week lead'],
  ['OV/EV code-signing certificate', 'Purchase; not a pilot blocker'],
  ['SMART App Launch', 'Requires an OAuth2 authorization server'],
  ['Claims transmission', 'Requires a clearinghouse trading-partner agreement'],
  ['DIMSE C-STORE', 'Requires a gateway, or a modality that speaks DICOMweb'],
  ['Warm standby', 'Infrastructure, not application code'],
], [200, 280]);


// ─────────────────────────────────────────────────────────────────────
h1('9.14 What was actually run');
p('Every claim above was checked on this checkout on 3 December 2026. The commands and their results:');
table([
  ['Check', 'Result'],
  ['node check.mjs (syntax, await audit, 4-way bundle drift, packaging parity, icons)', 'ALL CHECKS PASSED'],
  ['npm run guard (canonical bundle)', 'worktree clean'],
  ['npm test', '188 / 188 passing, 21 files'],
  ['Scoring/co-sign/alert smoke (real server, ephemeral DB)', '19 / 19'],
  ['Chemo co-sign gate smoke', '9 / 9'],
  ['Tumor board, caregiver, timeline, setup, backups, 837P, DICOM smoke', '34 / 34'],
], [330, 150]);
p('The smoke tests boot src/server.js with an ephemeral database and drive the real HTTP surface with a real session; they are not unit tests against mocks. They cover the refusals as well as the successes: the blocked cycle advance, the self-signature, the revoked token, the file without a DICM prefix, the claim with no service lines.');
p('Not run: a browser click-through of the new panels. The page scripts are syntax-parsed by check.mjs and served by the same bundles as before, but nobody has looked at the Decision Support card, the tumor-board panel or the caregiver card in a running window. That is a real gap between "the code is verified" and "the screen is verified", and this report would be dishonest to blur it.');

h2('9.15 Where the score is now');
p('2.6.8 was 7.8, 2.7.1 was 8.1. This is 8.4, and the movement is not from new screens:');
table([
  ['Axis', '2.7.1', 'Now', 'Why it moved'],
  ['Functional breadth', '8.5', '9.0', 'Boards, caregiver access, claims, DICOM ingest, setup, patient plan'],
  ['Test depth', '8.2', '8.5', '188 tests; three end-to-end smoke runs covering refusals'],
  ['Security engineering', '8.4', '8.6', 'Token-scoped access with immediate revocation; co-signature gate; audited overrides'],
  ['Regulatory / documentation', '8.0', '8.2', 'Timeline and consent trail strengthen the HIPAA story; this part documented'],
  ['Operations & release', '7.2', '7.7', 'In-app restore drill; setup checklist; offline queue'],
  ['Maintainability', '7.2', '7.4', 'Pure modules with tests instead of logic buried in route handlers'],
  ['Overall', '8.1', '8.4', 'Still one clinic and one operator; still not multi-tenant'],
], [120, 55, 55, 250]);

h2('The honest closing note, updated');
p('Ten named gaps produced roughly 2,800 lines: four route files, three pure modules, one migration and a page of UI per gap. What did not change is the sentence from page 39 — for one clinic, one operator, one VM, this is real software with real safeguards; as a regulated multi-tenant product it is not there yet.');
p('The most useful thing about this part is not any single feature. It is that the list on page 36 got shorter, and the items that remain are now almost all things that money and signatures buy rather than things that code fixes. That is the right shape for a project at this stage: the engineering debt is small enough to name, and the remaining risk sits where a single developer cannot retire it alone.');


footer();

// ─────────────────────────────────────────────────────────────────────
// 9.16 — the whole-system re-rating, written after the fixes it reports.
h1('9.16 Re-rating the whole system: 8.3');
p('This supersedes §9.15, which predated the fixes below and weighted intent as much as evidence. Every claim here was measured on this checkout on 3 December 2026.', 8.3);

h2('The scorecard, weighted');
table([
  ['Axis', 'Wt', '2.7.1', 'Now', 'Evidence behind "Now"'],
  ['Clinical correctness & safety', '20%', '8.3', '8.3', 'Tested scoring (31 tests), co-signature gate, audited overrides; still no clinician sign-off on thresholds'],
  ['Security engineering', '20%', '8.4', '8.1', 'Deny-by-default enforced by test; 7 advisories → 0; no penetration test'],
  ['Functional coverage', '15%', '8.5', '8.6', 'Boards, caregiver tokens, claims, DICOMweb, setup, patient plan; payer transmission and SMART still absent'],
  ['Test depth & verification', '15%', '8.2', '8.6', '222 tests in 22 files, 84.1% lines, load test, clean-host rehearsal, a11y gate'],
  ['Privacy / HIPAA posture', '10%', '8.0', '8.2', 'Encryption, hash-chained audit, consent, minimum-necessary scopes; no BAA'],
  ['Reliability & durability', '8%', '7.2', '8.3', 'Atomic snapshots, verified drill, clean-host rehearsal 12/12; still a single node'],
  ['Operability & release', '7%', '7.2', '8.3', '4 CI workflows, 4 targets, setup checks, one version map with a guard'],
  ['UX & accessibility', '5%', '6.4', '7.4', '17 unlabelled controls fixed, axe clean live; contrast unmeasured, narrow widths wrap'],
  ['Weighted total', '100%', '8.1', '8.3', '8.29 → 8.3 (1.66 + 1.62 + 1.29 + 1.29 + 0.82 + 0.66 + 0.58 + 0.37)'],
], [104, 26, 30, 30, 293], 7.4);

h2('What earned the four tenths');
bullet('Dependencies: zero advisories, down from one critical and one high. Capacitor is a build tool, so it moved to devDependencies and its tree is pinned to patched majors; the shipped server tree was already clean.', 8.2);
bullet('Tests: 222 passing in 22 files, plus a coverage number that did not exist before — 84.1% of lines, 63.9% of branches, on loaded files.', 8.2);
bullet('Load: 98.7 req/s sustained on GET /api/sync at p95 5.9 ms and p99 23.5 ms with zero errors; offered ~2,900 req/s and absorbed it. A clinic behind one NAT hits the 300/min per-address limiter before the database.', 8.2);
bullet('Restore: a seeded clinic is snapshotted, its host directory deleted, and the real server booted on a clean directory holding only the backup — 12/12, including login, PHI decryption and an authenticated read.', 8.2);
bullet('Accessibility: axe over all eight pages is now part of the test run; it found 17 controls with no accessible name across three pages, all fixed. axe on the live record view reports 0 WCAG A/AA violations.', 8.2);
bullet('Screens: driving the real app found what no test could — the tumor-board tab had no navigation entry, so the panel shipped last release was unreachable. Fixed, and the board, caregiver and timeline panels were confirmed rendering with live data.', 8.2);

h2('What still caps it');
p('Five axes sit below the overall for reasons code cannot close: no clinician has signed the thresholds; no third-party penetration test; no pilot clinic and no signed BAA; payer transmission, SMART and DIMSE need trading partners or a gateway; and no second host for failover. Contrast is unmeasured (axe returns it incomplete on this dark theme) and the record screens wrap at phone width.', 8.3);
p('The honest reading: 8.3 is a system one clinic could run with real safeguards and a named risk list. It is not a platform, and what remains is money and signatures, not engineering.', 8.3);

// ── Footers, once, for every page of Part 9 ─────────────────────────────
const finalTotal = pdf.getPageCount();
for (let i = 51; i < finalTotal; i++) {
  const pg = pdf.getPage(i);
  pg.drawLine({ start: { x: M, y: M - 12 }, end: { x: W - M, y: M - 12 }, thickness: 0.5, color: rule });
  pg.drawText('3 December 2026 · build report page ' + (i + 1) + ' of ' + finalTotal,
    { x: M, y: M - 24, size: 7.5, font: regular, color: dim });
}

writeFileSync(OUT, await pdf.save());
console.log('wrote', OUT, 'pages:', pdf.getPageCount(), '(base 51)');
