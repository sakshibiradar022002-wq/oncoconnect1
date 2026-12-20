// Scheduling and slot booking against the real server:
// time zones (local date keys), double-booking, blocked/closed dates,
// one-off availability saved through the doctor API, cancel and rebook.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { rmSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import net from 'node:net';

const APP = resolve('VELTRUVIA Server/resources/app');
const PORT = 3134;
const base = `http://localhost:${PORT}`;
const tmpDir = join(APP, 'scheduling-tmp');
const DOC_PASSWORD = 'testdoc123';

// Pick a time zone whose local date differs from UTC right now, so the old
// toISOString()-based date keys would fail this test.
const utcHour = new Date().getUTCHours();
const TZ = utcHour >= 10 ? 'Pacific/Kiritimati' : 'Pacific/Pago_Pago';

// Local calendar helpers for TZ (independent of the server process).
function localParts(d = new Date()) {
  const f = new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit',
  });
  const p = Object.fromEntries(f.formatToParts(d).map(x => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
}
function addDays(dateStr, n) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return dt.toISOString().slice(0, 10);
}

rmSync(tmpDir, { recursive: true, force: true });
mkdirSync(tmpDir, { recursive: true });

await new Promise((res, rej) => {
  const probe = net.createServer();
  probe.once('error', () => rej(new Error(`Port ${PORT} in use`)));
  probe.listen(PORT, '127.0.0.1', () => probe.close(res));
});

const server = spawn('node', ['src/server.js'], {
  cwd: APP,
  env: {
    ...process.env,
    TZ,
    JWT_SECRET: 'scheduling-secret',
    PHI_ENCRYPTION_KEY: 'test-phi-key-32-bytes-long-here',
    DB_PATH: join(tmpDir, 'test.db'),
    PORT: String(PORT),
    NODE_ENV: 'test',
    VELTRUVIA_DEMO: 'true',
    VELTRUVIA_DEMO_PASSWORD: DOC_PASSWORD,
    GMAIL_USER: '', GMAIL_APP_PASSWORD: '', RESEND_API_KEY: '',
    SMTP_HOST: '', SMTP_USER: '', SMTP_PASS: '',
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let out = '';
server.stdout.on('data', (d) => { out += d; });
server.stderr.on('data', (d) => { out += d; });

test.after(() => {
  server.kill('SIGKILL');
  try { rmSync(tmpDir, { recursive: true, force: true }); } catch {}
  setImmediate(() => process.exit(0));
});

const cookieOf = (sc) => (sc || '').split(',').map((c) => c.trim().split(';')[0]).join('; ');
async function call(method, path, body = null, cookie = '') {
  const opts = { method, headers: { 'Content-Type': 'application/json' } };
  if (cookie) opts.headers.Cookie = cookie;
  if (body) opts.body = JSON.stringify(body);
  const r = await fetch(base + path, opts);
  let data; try { data = await r.json(); } catch { data = null; }
  return { status: r.status, data, setCookie: r.headers.get('set-cookie') || '' };
}

let doctorCookie = '';
let patientCookie = '';
let docId = '';
const today = localParts();
const targetDate = addDays(today, 3);
const blockedDate = addDays(today, 4);

before(async () => {
  for (let i = 0; i < 60; i++) {
    try { const r = await fetch(`${base}/health`); if (r.ok) break; } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  const d = await call('POST', '/api/auth/login', { email: 'test@example.com', password: DOC_PASSWORD });
  assert.equal(d.status, 200, JSON.stringify(d.data));
  doctorCookie = cookieOf(d.setCookie);
  // Doctor id = session subject; find it from a saved patient record or profile.
  const prof = await call('GET', '/api/auth/me', null, doctorCookie);
  docId = prof.data?.user?.id || prof.data?.id || '';
  if (!docId) {
    const sync = await call('GET', '/api/sync', null, doctorCookie);
    for (const [k, v] of Object.entries(sync.data?.keys || {})) {
      if (k.startsWith('pat_') && v?.v?.docId) { docId = v.v.docId; break; }
    }
  }
  const p = await call('POST', '/api/sync/patient-login', { mrn: '12345', password: 'testpat123' });
  assert.equal(p.status, 200, JSON.stringify(p.data));
  patientCookie = cookieOf(p.setCookie);
});

test('slot keys use the server local date, not the UTC date', async () => {
  const r = await call('GET', `/api/sync/get-slots/${encodeURIComponent(docId || 'doc_demo')}?days=10`);
  assert.equal(r.status, 200, JSON.stringify(r.data));
  const keys = Object.keys(r.data.slots || {});
  assert.ok(keys.length > 0, 'default availability offers weekday slots');
  for (const k of keys) {
    assert.ok(k >= today, `slot date ${k} is before local today ${today}`);
    assert.ok(k <= addDays(today, 10), `slot date ${k} is beyond the local window`);
  }
});

test('doctor saves one-off date rows; a blocked date offers no slots', async () => {
  const r = await call('PUT', '/api/schedule/availability', {
    slots: [
      { date: targetDate, startTime: '10:00', endTime: '11:00', slotDuration: 30 },
      { date: blockedDate, startTime: '10:00', endTime: '11:00', blocked: true },
    ],
  }, doctorCookie);
  assert.equal(r.status, 200, JSON.stringify(r.data));

  const pub = await call('GET', `/api/sync/get-slots/${encodeURIComponent(docId || 'doc_demo')}?days=14`);
  assert.equal(pub.status, 200);
  assert.ok(pub.data.slots[targetDate], 'one-off date row is offered');
  assert.ok(pub.data.slots[targetDate].some(s => s.time === '10:30'), '10:30 slot exists');
  assert.equal(pub.data.slots[blockedDate], undefined, 'blocked date offers no slots');

  const pat = await call('GET', '/api/schedule/slots?days=14', null, patientCookie);
  assert.equal(pat.status, 200, JSON.stringify(pat.data));
  assert.ok(pat.data.slots[targetDate], 'patient slot picker sees the one-off date');
  assert.equal(pat.data.slots[blockedDate], undefined, 'patient slot picker hides the blocked date');
});

let apptId = '';
test('patient books a real slot; a second booking is refused', async () => {
  const first = await call('POST', '/api/schedule/book', {
    date: targetDate, startTime: '10:30', type: 'Lab Review',
  }, patientCookie);
  assert.equal(first.status, 201, JSON.stringify(first.data));
  assert.equal(first.data.appointment.status, 'pending');
  assert.equal(first.data.appointment.endTime, '11:00');
  apptId = first.data.appointment.id;

  const again = await call('POST', '/api/schedule/book', {
    date: targetDate, startTime: '10:30',
  }, patientCookie);
  assert.equal(again.status, 409, 'double-booking must be refused');

  const taken = await call('GET', '/api/sync/get-slots/' + encodeURIComponent(docId || 'doc_demo') + '?days=14');
  assert.ok(!taken.data.slots[targetDate].some(s => s.time === '10:30'), 'booked slot is no longer offered');
});

test('doctor cannot double-book over a patient booking', async () => {
  const r = await call('POST', '/api/schedule/appointments', {
    patientMrn: '12345', date: targetDate, startTime: '10:30', endTime: '11:00', type: 'Follow-up',
  }, doctorCookie);
  assert.equal(r.status, 409, JSON.stringify(r.data));
});

test('a booking in the shared app store blocks the same time range', async () => {
  const otherDate = addDays(today, 5);
  const r = await call('PUT', '/api/schedule/availability', {
    slots: [{ date: otherDate, startTime: '09:00', endTime: '10:00', slotDuration: 30 }],
  }, doctorCookie);
  assert.equal(r.status, 200);
  const push = await call('POST', '/api/sync/save-appointment', {
    mrn: '12345',
    appointment: { date: otherDate, time: '09:15', endTime: '09:45', status: 'Confirmed', type: 'Follow-up' },
  }, doctorCookie);
  assert.equal(push.status, 200, JSON.stringify(push.data));
  const book = await call('POST', '/api/schedule/book', { date: otherDate, startTime: '09:00' }, patientCookie);
  assert.equal(book.status, 409, 'overlapping range in the shared store blocks the slot: ' + JSON.stringify(book.data));
});

test('cancel frees the slot and the patient can rebook (reschedule)', async () => {
  const c = await call('POST', '/api/schedule/cancel', { appointmentId: apptId }, patientCookie);
  assert.equal(c.status, 200, JSON.stringify(c.data));

  const slots = await call('GET', '/api/schedule/slots?days=14', null, patientCookie);
  assert.ok(slots.data.slots[targetDate]?.some(s => s.time === '10:30'), 'cancelled slot is offered again');

  const rebook = await call('POST', '/api/schedule/book', { date: targetDate, startTime: '10:30' }, patientCookie);
  assert.equal(rebook.status, 201, 'rebook after cancel works: ' + JSON.stringify(rebook.data));
});

test('booking a past date is rejected', async () => {
  const past = addDays(today, -1);
  const r = await call('POST', '/api/schedule/book', { date: past, startTime: '10:00' }, patientCookie);
  // Not an available slot anyway — either way it must not be created.
  assert.ok([400, 401].includes(r.status) || (r.status >= 400 && r.status < 500), 'past date rejected: ' + r.status);
});
