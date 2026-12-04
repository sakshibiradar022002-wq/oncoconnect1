// ═══════════════════════════════════════════════════════════════════════
// X12 837P — professional claim export (pure, testable).
// ═══════════════════════════════════════════════════════════════════════
// The billing tables already capture claims and line items but there was no
// way to hand a claim to a payer or clearinghouse. This builds the 005010X222A1
// 837P envelope and one claim loop per claim. It is deliberately a *file*,
// not a live submission: a clearinghouse connection is a vendor contract,
// while a correct 837P is something this system can produce today.
//
// Segment counting matters: SE01 must equal the number of segments from ST
// through SE inclusive. The builder counts as it writes instead of guessing.

const ISA_FIXED = {
  version: '00501',
  controlVersion: '005010X222A1',
};

const pad = (v, len, char = ' ') => String(v ?? '').slice(0, len).padEnd(len, char);
const money = v => (Number(v || 0)).toFixed(2);
const clean = v => String(v ?? '').replace(/[*~:^]/g, ' ').trim();

// X12 dates: CCYYMMDD. Accepts "2026-12-02" or a Date.
export function x12Date(value, fallback = new Date()) {
  const d = value ? new Date(value) : fallback;
  if (Number.isNaN(d.getTime())) return x12Date(null, fallback);
  return d.toISOString().slice(0, 10).replace(/-/g, '');
}
export function x12Time(value, fallback = new Date()) {
  const d = value ? new Date(value) : fallback;
  if (Number.isNaN(d.getTime())) return '1200';
  return d.toISOString().slice(11, 16).replace(':', '');
}

/**
 * @param {object} input
 * @param {string} input.senderId         up to 15 chars
 * @param {string} input.receiverId       up to 15 chars
 * @param {string} input.billingNpi
 * @param {string} input.billingTaxId
 * @param {string} input.billingName
 * @param {string} [input.contactPhone]
 * @param {Array}  input.claims           [{ claimNumber, patientLastName, patientFirstName,
 *                                          memberId, payerName, payerId, totalCharged,
 *                                          diagnoses:[icd10], lines:[{cpt, charge, units, description}] }]
 * @param {Date}   [input.now]
 * @returns {{ ok:boolean, text:string, errors:string[], claimCount:number, segmentCount:number }}
 */
export function build837P(input = {}) {
  const errors = [];
  const claims = Array.isArray(input.claims) ? input.claims : [];
  if (!claims.length) errors.push('No claims to export.');
  if (!input.billingNpi) errors.push('Billing NPI is required (NM1*85).');
  if (!input.billingTaxId) errors.push('Billing tax ID is required (REF*EI).');

  const now = input.now || new Date();
  const date = x12Date(null, now);
  const time = x12Time(null, now);
  const sender = pad(clean(input.senderId || 'VELTRUVIA') || 'VELTRUVIA', 15).replace(/ /g, ' ').padEnd(15, ' ');
  const receiver = pad(clean(input.receiverId || 'CLEARINGHOUSE') || 'CLEARINGHOUSE', 15, ' ');
  const control = String(Math.floor(Math.random() * 900000000) + 100000000);
  const groupControl = '1';
  const segments = [];

  segments.push([
    'ISA', '00', pad('', 10), '00', pad('', 10),
    'ZZ', sender, 'ZZ', receiver,
    date.slice(2), time, '^', ISA_FIXED.version, control, '0', 'P', ':',
  ].join('*') + '~');

  segments.push(['GS', 'HC', sender.trim(), receiver.trim(), date, time, groupControl, 'X', ISA_FIXED.controlVersion].join('*') + '~');
  segments.push(['ST', '837', '0001', ISA_FIXED.controlVersion].join('*') + '~');
  segments.push(['BHT', '0019', '00', 'VLT' + control, date, time, 'CH'].join('*') + '~');

  // 1000A submitter / 1000B receiver
  segments.push(['NM1', '41', '2', clean(input.billingName || 'VELTRUVIA CLINIC'), '', '', '', '', '46', clean(input.billingTaxId || '')].join('*') + '~');
  segments.push(['PER', 'IC', 'CLINIC', 'TE', clean(input.contactPhone || '0000000000')].join('*') + '~');
  segments.push(['NM1', '40', '2', clean(input.receiverName || 'CLEARINGHOUSE')].join('*') + '~');

  // 2000A billing provider HL
  segments.push(['HL', '1', '', '20', '1'].join('*') + '~');
  segments.push(['PRV', 'BI', 'PXC', '207Q00000X'].join('*') + '~');
  segments.push(['NM1', '85', '2', clean(input.billingName || 'VELTRUVIA CLINIC'), '', '', '', '', 'XX', clean(input.billingNpi || '')].join('*') + '~');
  segments.push(['REF', 'EI', clean(input.billingTaxId || '')].join('*') + '~');

  let hl = 2;
  for (const c of claims) {
    const lines = Array.isArray(c.lines) && c.lines.length ? c.lines : [];
    if (!lines.length) { errors.push(`Claim ${c.claimNumber || '(no number)'} has no service lines.`); continue; }
    const total = lines.reduce((s, l) => s + Number(l.charge || 0) * Number(l.units || 1), 0);

    segments.push(['HL', String(hl++), '1', '22', '0'].join('*') + '~');
    segments.push(['SBR', 'P', '18', '', '', '', '', '', '', 'CI'].join('*') + '~');
    segments.push(['NM1', 'IL', '1', clean(c.patientLastName || 'UNKNOWN'), clean(c.patientFirstName || 'PATIENT'), '', '', '', 'MI', clean(c.memberId || 'UNKNOWN')].join('*') + '~');
    segments.push(['NM1', 'PR', '2', clean(c.payerName || 'UNKNOWN PAYER'), '', '', '', '', 'PI', clean(c.payerId || '')].join('*') + '~');
    segments.push(['CLM', clean(c.claimNumber || ''), money(total || c.totalCharged), '', '', '11:B:1', 'Y', 'A', 'Y', 'Y'].join('*') + '~');

    const dx = (Array.isArray(c.diagnoses) ? c.diagnoses : []).filter(Boolean).slice(0, 4);
    if (dx.length) {
      segments.push(['HI', ...dx.map((code, i) => `${['ABK', 'ABF', 'ABF', 'ABF'][i] || 'ABF'}:${clean(code)}`)].join('*') + '~');
    }

    lines.forEach((l, i) => {
      segments.push(['LX', String(i + 1)].join('*') + '~');
      segments.push(['SV1', `HC:${clean(l.cpt || '')}`, money(l.charge), 'UN', String(l.units || 1), '', '', '', '', '', '', '', '1'].join('*') + '~');
      if (l.description) segments.push(['NTE', 'ADD', clean(l.description).slice(0, 80)].join('*') + '~');
    });
  }

  segments.push(['SE', String(segments.length - 2 + 1), '0001'].join('*') + '~');
  segments.push(['GE', '1', groupControl].join('*') + '~');
  segments.push(['IEA', '1', control].join('*') + '~');

  return {
    ok: errors.length === 0,
    text: segments.join(''),
    errors,
    claimCount: claims.length,
    segmentCount: segments.length,
  };
}

/** Rough structural check used by tests and the export endpoint. */
export function validate837P(text = '') {
  const segs = String(text).split('~').map(s => s.trim()).filter(Boolean);
  const problems = [];
  if (!segs.length) return { ok: false, problems: ['empty'] };
  if (!segs[0].startsWith('ISA*')) problems.push('first segment must be ISA');
  if (!segs[segs.length - 1].startsWith('IEA*')) problems.push('last segment must be IEA');
  const st = segs.find(s => s.startsWith('ST*'));
  const se = segs.find(s => s.startsWith('SE*'));
  if (!st || !se) problems.push('missing ST or SE');
  if (st && se) {
    const seCount = Number(se.split('*')[1]);
    const stIndex = segs.findIndex(s => s.startsWith('ST*'));
    const seIndex = segs.findIndex(s => s.startsWith('SE*'));
    const actual = seIndex - stIndex + 1;
    if (seCount !== actual) problems.push(`SE01 says ${seCount}, actual ${actual}`);
  }
  return { ok: problems.length === 0, problems };
}
